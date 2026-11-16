# -*- coding: utf-8 -*-
"""Lambda behind the HTTP API. Every route is already authenticated: API
Gateway validates the Cognito JWT before the call gets here.

    GET  /status     state of the regeneration
    GET  /dashboard  state + a short-lived link to the generated HTML
    POST /refresh    starts a regeneration in the background (202). Optional
                     JSON body {"annual": bool, "aporte": bool, "watch": bool}
                     picks the optional tabs to compute; all off by default.

It only depends on boto3 (bundled with the Lambda runtime), so it ships
without pandas & co. and starts fast."""

import base64
import json
import os

from .status import DASHBOARD_KEY, RefreshStatus

LINK_SECONDS = 300
OPTIONAL_TABS = ("annual", "aporte", "watch")


class DashboardApi:

    def __init__(self, s3, lambda_client, bucket, worker_function):
        self._s3 = s3
        self._lambda = lambda_client
        self._bucket = bucket
        self._worker = worker_function
        self._status = RefreshStatus(s3, bucket)

    def handle(self, event):
        route = event.get("routeKey", "")
        if route == "GET /status":
            return _response(200, self._status.read())
        if route == "GET /dashboard":
            return _response(200, self._dashboard())
        if route == "POST /refresh":
            return self._refresh(_options(event))
        return _response(404, {"error": f"ruta desconocida: {route}"})

    def _dashboard(self):
        status = self._status.read()
        url = None
        if status.get("dashboard"):
            url = self._s3.generate_presigned_url(
                "get_object", Params={"Bucket": self._bucket, "Key": DASHBOARD_KEY},
                ExpiresIn=LINK_SECONDS)
        return {"status": status, "url": url}

    def _refresh(self, options):
        status = self._status.read()
        if self._status.is_running(status):
            return _response(409, status)
        status = self._status.start()
        try:
            self._lambda.invoke(FunctionName=self._worker, InvocationType="Event",
                                Payload=json.dumps(options).encode("utf-8"))
        except Exception as error:
            return _response(502, self._status.fail(f"No se pudo lanzar el recalculo: {error}"))
        return _response(202, status)


def _options(event):
    """Which optional tabs to compute, from the request body. Anything missing
    or unreadable counts as off."""
    body = event.get("body") or ""
    if event.get("isBase64Encoded"):
        body = base64.b64decode(body).decode("utf-8")
    try:
        requested = json.loads(body) if body else {}
    except ValueError:
        requested = {}
    if not isinstance(requested, dict):
        requested = {}
    return {tab: requested.get(tab) is True for tab in OPTIONAL_TABS}


def _response(code, body):
    return {"statusCode": code, "headers": {"Content-Type": "application/json"},
            "body": json.dumps(body)}


_api = None


def handler(event, context):
    global _api
    if _api is None:
        import boto3
        _api = DashboardApi(boto3.client("s3"), boto3.client("lambda"),
                            os.environ["DATA_BUCKET"], os.environ["WORKER_FUNCTION"])
    return _api.handle(event)
