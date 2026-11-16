# -*- coding: utf-8 -*-
"""Builds the whole portfolio out of the spreadsheet and the market."""

from .annual_summary import AnnualSummary
from .contribution_plan import ContributionPlan
from .position_tracker import PositionTracker
from .report_builder import ReportBuilder
from .snapshot import PortfolioSnapshot
from .transaction_ledger import TransactionLedger


class SnapshotBuilder:
    """Computes the entire portfolio: the full one and one version per year
    with purchases.

    The per-year scope does not hide rows, it recomputes: when 2025 is picked,
    the units, average cost, invested amount and P&L of each position come only
    from what was traded in 2025.
    """

    def __init__(self, workbook, prices, fx, watchlist=None, history=None, ccl=None,
                 with_contribution=True):
        self._workbook = workbook
        self._prices = prices
        self._fx = fx
        self._watchlist = watchlist
        self._history = history
        self._ccl = ccl
        self._with_contribution = with_contribution
        self._reports = ReportBuilder(workbook, prices)

    def build(self):
        positions = self._positions()
        reports = self._reports.build(positions)
        reports_by_year = {y: self._reports.build(self._positions(y)) for y in self._buy_years(positions)}
        return PortfolioSnapshot(
            reports=reports,
            reports_by_year=reports_by_year,
            annual=self._annual(),
            fx=self._fx,
            transactions=TransactionLedger(self._workbook.all_transactions(), reports).rows(),
            watchlist=self._watched_rows(),
            ccl=self._ccl,
            contribution=self._contribution(),
            sections=self._sections(),
        )

    def _contribution(self):
        if not self._with_contribution:
            return None
        return ContributionPlan(self._workbook.contribution, self._ccl).as_dict()

    def _sections(self):
        enabled = {"annual": self._history is not None,
                   "aporte": self._with_contribution,
                   "watch": self._watchlist is not None}
        return frozenset(name for name, on in enabled.items() if on)

    def _annual(self):
        """Needs historical prices; without them the tab is simply empty."""
        if self._history is None:
            return []
        return AnnualSummary(self._workbook, self._prices, self._fx, self._history).rows()

    def _watched_rows(self):
        """La watchlist no tiene posiciones: son instrumentos que se siguen sin
        tenerlos, asi que no pasa por el calculo de cartera."""
        if self._watchlist is None or not self._workbook.watchlist:
            return []
        return self._watchlist.rows(self._workbook.watchlist)

    def _positions(self, year=None):
        return PositionTracker(self._fx, year).track_all(self._workbook)

    @staticmethod
    def _buy_years(positions):
        """Years that actually had purchases, from the most recent to the
        oldest -- these are the options of the year filter."""
        years = {year for by_ticker in positions.values()
                 for position in by_ticker.values() for year in position.buy_years}
        return sorted(years, reverse=True)
