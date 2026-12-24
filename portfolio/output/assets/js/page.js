// On narrow screens the header row is hidden (rows become cards), so sorting
// moves to this select + direction button. Only visible there; its options are
// filled by renderHead because their labels depend on the currency.
function sortControlHtml(marketKey) {
  return `<span class="mobile-sort">
        <select data-role="sort" data-market="${marketKey}" aria-label="Ordenar por"></select>
        <button type="button" data-role="sortdir" data-market="${marketKey}" aria-label="Invertir orden"></button>
      </span>`;
}

function buildPage(marketKey) {
  const isGeneral = marketKey === 'general';
  const isTx = marketKey === 'tx';
  const defaultCurrency = DEFAULT_CURRENCY[marketKey];

  const page = document.createElement('div');
  page.className = 'page';
  page.id = 'page-' + marketKey;

  let html = '';

  if (marketKey === 'aporte') {
    page.innerHTML = contributionHtml();
    return page;
  }

  if (marketKey === 'annual') {
    html += `<div class="approx-note">Cada año es el portfolio completo al 31/12 de ese año (click en un año para ver el detalle por instrumento). <strong>Base Inicial</strong>: lo que valia el portfolio al cierre del año anterior (invertido + P&L no realizado a esa fecha). <strong>Aporte</strong>: lo comprado en el año; <strong>Aporte Neto</strong> descuenta lo que ingreso por ventas. <strong>P&L No Realizado</strong>: valor al cierre contra el costo de lo que se tenia al 31/12 (el año en curso usa el precio de hoy). <strong>P&L Realizado</strong>: resultado de las ventas de ese año. <strong>Resultado del Año</strong>: Valor al Cierre − Base Inicial − Aporte Neto (= variacion del no realizado + realizado); el % es sobre Base Inicial + Compras. Queda vacio si falta algun precio historico.</div>`;
    html += `<div class="toolbar">
      <select data-role="currency" data-market="${marketKey}">
        <option value="ars" ${defaultCurrency==='ars'?'selected':''}>Moneda: ARS</option>
        <option value="usd" ${defaultCurrency==='usd'?'selected':''}>Moneda: USD</option>
      </select>
      <label class="toolbar-check">
        <input type="checkbox" data-role="excludersu" data-market="${marketKey}"> Excluir RSU
      </label>
      ${sortControlHtml(marketKey)}
      <span class="count" data-role="count" data-market="${marketKey}"></span>
    </div>`;
  } else if (marketKey === 'watch') {
    // no hay posicion ni moneda que elegir: son instrumentos que se siguen,
    // asi que alcanza con buscar por ticker o nombre.
    html += `<div class="toolbar">
      <input type="text" placeholder="Buscar ticker o nombre..." data-role="search" data-market="${marketKey}">
      ${sortControlHtml(marketKey)}
      <span class="count" data-role="count" data-market="${marketKey}"></span>
    </div>`;
  } else if (isTx) {
    const typeOptions = PORTFOLIO_KEYS;
    html += `<div class="toolbar">
      <input type="text" placeholder="Buscar ticker..." data-role="search" data-market="${marketKey}">
      <select data-role="type" data-market="${marketKey}">
        <option value="">Todos los portfolios</option>
        ${typeOptions.map(t => `<option value="${t}">${TAB_LABELS[t]}</option>`).join('')}
      </select>
      ${yearSelectHtml(marketKey, allBuyYears())}
      ${sortControlHtml(marketKey)}
      <span class="count" data-role="count" data-market="${marketKey}"></span>
    </div>`;
  } else if (isGeneral) {
    const anyApprox = PORTFOLIO_KEYS.some(m => DATA.markets[m].rows.some(r => r.fx_approx));
    html += `<div id="kpis-${marketKey}"></div>`;
    html += `<div class="unpriced-note" id="unpricednote-${marketKey}"></div>`;
    html += `<div class="approx-note" id="scopenote-${marketKey}" style="display:none"></div>`;
    if (anyApprox) {
      html += `<div class="approx-note">Uno o mas portfolios tienen posiciones con montos aproximados en la moneda no nativa (se convirtieron al tipo de cambio de HOY para esa operacion puntual, no historico). Mira el detalle en la pestana de cada tipo de instrumento.</div>`;
    }
    // same charts as the per-instrument-type tabs, except here each bar and
    // each slice is a whole portfolio instead of a single position; the
    // sector chart aggregates every underlying position across portfolios.
    html += `<div class="charts">
      <div class="chart-card"><canvas id="bar-${marketKey}"></canvas></div>
      <div class="chart-card"><canvas id="pie-${marketKey}"></canvas></div>
      <div class="chart-card"><canvas id="sector-${marketKey}"></canvas></div>
    </div>`;
    html += `<div class="toolbar">
      ${yearSelectHtml(marketKey, allBuyYears())}
      <select data-role="currency" data-market="${marketKey}">
        <option value="ars" ${defaultCurrency==='ars'?'selected':''}>Moneda: ARS</option>
        <option value="usd" ${defaultCurrency==='usd'?'selected':''}>Moneda: USD</option>
      </select>
      <label class="toolbar-check">
        <input type="checkbox" data-role="excludersu" data-market="${marketKey}"> Excluir RSU
      </label>
      ${sortControlHtml(marketKey)}
    </div>`;
  } else {
    const rows = DATA.markets[marketKey].rows;
    const hasApprox = rows.some(r => r.fx_approx);
    html += `<div id="kpis-${marketKey}"></div>`;
    html += `<div class="unpriced-note" id="unpricednote-${marketKey}"></div>`;
    html += `<div class="approx-note" id="scopenote-${marketKey}" style="display:none"></div>`;
    if (hasApprox) {
      html += `<div class="approx-note">Algunas operaciones de esta posicion no tienen cargado el monto en la otra moneda (columna opcional en la hoja de transacciones), asi que para esas puntualmente se aproximo al tipo de cambio de HOY en vez del historico de esa operacion. El resto usa el monto real que cargaste.</div>`;
    }
    html += `<div class="charts">
      <div class="chart-card"><canvas id="bar-${marketKey}"></canvas></div>
      <div class="chart-card"><canvas id="pie-${marketKey}"></canvas></div>
      <div class="chart-card"><canvas id="sector-${marketKey}"></canvas></div>
    </div>`;

    const sectorOptions = uniqueSorted(rows, 'sector');
    const instTypeOptions = uniqueSorted(rows, 'instrument_type');
    html += `<div class="toolbar">
      <input type="text" placeholder="Buscar ticker o nombre..." data-role="search" data-market="${marketKey}">
      <select data-role="sector" data-market="${marketKey}">
        <option value="">Todos los sectores</option>
        ${sectorOptions.map(s => `<option value="${s}">${s}</option>`).join('')}
      </select>
      <select data-role="insttype" data-market="${marketKey}">
        <option value="">Todos los tipos</option>
        ${instTypeOptions.map(t => `<option value="${t}">${t}</option>`).join('')}
      </select>
      ${yearSelectHtml(marketKey, marketYears(marketKey))}
      <select data-role="currency" data-market="${marketKey}">
        <option value="ars" ${defaultCurrency==='ars'?'selected':''}>Moneda: ARS</option>
        <option value="usd" ${defaultCurrency==='usd'?'selected':''}>Moneda: USD</option>
      </select>
      <label class="toolbar-check">
        <input type="checkbox" data-role="showclosed" data-market="${marketKey}"> Ver cerradas
      </label>
      ${sortControlHtml(marketKey)}
      <span class="count" data-role="count" data-market="${marketKey}"></span>
    </div>`;
  }

  html += `<div class="table-wrap" id="wrap-${marketKey}"><table id="table-${marketKey}">
    <thead data-role="thead" data-market="${marketKey}"></thead>
    <tbody></tbody>
  </table></div>
  <input type="range" class="hscroll" id="hscroll-${marketKey}" min="0" max="0" value="0" step="1">`;

  page.innerHTML = html;
  return page;
}

// Fila de encabezado que agrupa columnas contiguas del mismo metodo. Las que
// no pertenecen a ninguno quedan bajo una celda vacia, para que las columnas
// de abajo sigan alineadas.
function groupHeaderHtml(cols) {
  if (!cols.some(c => c.group)) return '';
  const spans = [];
  for (const col of cols) {
    const last = spans[spans.length - 1];
    if (last && last.group === col.group) last.span += 1;
    else spans.push({ group: col.group, span: 1 });
  }
  return `<tr class="groups">${spans.map(s =>
    `<th colspan="${s.span}" class="${s.group ? 'group group-' + s.group : ''}">`
    + `${s.group ? COLUMN_GROUPS[s.group] : ''}</th>`).join('')}</tr>`;
}

function renderHead(marketKey) {
  const currency = tableState[marketKey].currency;
  const cols = getCols(marketKey);
  const thead = document.querySelector(`thead[data-role="thead"][data-market="${marketKey}"]`);
  const headers = cols.map(c =>
    `<th data-key="${c.key}" data-market="${marketKey}">${colLabel(c, currency)}</th>`).join('');
  thead.innerHTML = groupHeaderHtml(cols) + `<tr>${headers}</tr>`;
  wireSortHeaders(marketKey);
  const sortEl = document.querySelector(`[data-role="sort"][data-market="${marketKey}"]`);
  if (sortEl) {
    sortEl.innerHTML = cols.map(c =>
      `<option value="${c.key}">Ordenar: ${cardLabel(c, currency)}</option>`).join('');
  }
  syncSortControls(marketKey);
}

// Sorts the table by a column; used by the headers and by the card-view select.
function setSort(marketKey, key, dir) {
  const cols = getCols(marketKey);
  const col = cols.find(c => c.key === key);
  tableState[marketKey].sort = { key, dir, dual: !!(col && col.dual) };
  applyFilters(marketKey, cols);
}

// Arrow on the sorted header and state of the card-view select/button.
function syncSortControls(marketKey) {
  const sort = tableState[marketKey].sort;
  document.querySelectorAll(`#table-${marketKey} th[data-key]`).forEach(h => {
    h.classList.remove('sorted-asc', 'sorted-desc');
    if (h.dataset.key === sort.key) h.classList.add(sort.dir === 1 ? 'sorted-asc' : 'sorted-desc');
  });
  const sortEl = document.querySelector(`[data-role="sort"][data-market="${marketKey}"]`);
  if (sortEl) sortEl.value = sort.key;
  const dirEl = document.querySelector(`[data-role="sortdir"][data-market="${marketKey}"]`);
  if (dirEl) dirEl.textContent = sort.dir === 1 ? '▲ Asc' : '▼ Desc';
}

function wireSortHeaders(marketKey) {
  document.querySelectorAll(`#table-${marketKey} th[data-key]`).forEach(th => {
    th.addEventListener('click', () => {
      const key = th.dataset.key;
      const cur = tableState[marketKey].sort;
      setSort(marketKey, key, (cur && cur.key === key) ? -cur.dir : -1);
    });
  });
}

function wireSortControls(marketKey) {
  const sortEl = document.querySelector(`[data-role="sort"][data-market="${marketKey}"]`);
  const dirEl = document.querySelector(`[data-role="sortdir"][data-market="${marketKey}"]`);
  if (sortEl) sortEl.addEventListener('change', () => setSort(marketKey, sortEl.value, -1));
  if (dirEl) dirEl.addEventListener('click', () => {
    const cur = tableState[marketKey].sort;
    setSort(marketKey, cur.key, -cur.dir);
  });
}

const hscrollSync = {};

function wireHScroll(marketKey) {
  const wrap = document.getElementById(`wrap-${marketKey}`);
  const slider = document.getElementById(`hscroll-${marketKey}`);

  const syncMax = () => {
    // page might be display:none (inactive tab) -> scrollWidth/clientWidth
    // both read 0 then; harmless, we resync when the tab becomes active.
    const max = Math.max(0, wrap.scrollWidth - wrap.clientWidth);
    slider.max = max;
    slider.disabled = max <= 0;
    if (Number(slider.value) > max) slider.value = max;
  };

  hscrollSync[marketKey] = syncMax;
  syncMax();
  window.addEventListener('resize', syncMax);
  setTimeout(syncMax, 50);

  slider.addEventListener('input', () => { wrap.scrollLeft = Number(slider.value); });
  wrap.addEventListener('scroll', () => { slider.value = wrap.scrollLeft; }, { passive: true });
}

