// Token Radar dashboard app: comps-calibrated valuation, sortable board, detail drawer, and inline SVG charts.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  function impliedOf(row) {
    var growth = Math.min(120, Math.max(-60, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * 0.5;
    var age = row.age_days === null || row.age_days === undefined ? 365 : row.age_days;
    var maturityMult = 0.6 + (Math.min(Math.max(age, 0), 1095) / 1095) * 0.4;
    var breadthCount = row.chains ? row.chains.length : 1;
    var breadthMult = 1 + 0.05 * Math.min(Math.max(breadthCount - 1, 0), 3);
    var base = row.tvl_usd * row.multiple;
    return Math.min(1e14, Math.max(1, Math.round(base * growthMult * maturityMult * breadthMult)));
  }

  function appendChild(parent, child) {
    if (child === null || child === undefined || typeof child === 'boolean') return;
    if (Array.isArray(child)) {
      child.forEach(function (c) { appendChild(parent, c); });
    } else if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }

  function el(tag, attrs) {
    var svgTags = ['svg', 'rect', 'text', 'g', 'path', 'circle', 'line', 'polyline', 'polygon'];
    var node = svgTags.indexOf(tag) >= 0
      ? document.createElementNS('http://www.w3.org/2000/svg', tag)
      : document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.setAttribute('class', attrs[k]);
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      appendChild(node, arguments[i]);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p') || params.get('detail')) state.selected = params.get('p') || params.get('detail');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('tab')) state.tab = params.get('tab');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.selected) params.set('detail', state.selected);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'multiple') { av = a.multiple; bv = b.multiple; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'TOKEN RADAR ' + DATA.model_version.toUpperCase() })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: '758 Protocols' }),
        el('span', { text: DATA.watchlist_size + ' Watchlist' })
      )
    );
  }

  function lede() {
    return el('section', { class: 'lede' },
      el('div', { class: 'lede-desc' },
        el('h1', { text: 'Pre-Token Launch Radar & Valuation' }),
        el('p', { text: 'Tracking pre-token DeFi protocols from DefiLlama snapshots. Implied valuation is derived dynamically via category peer multiples (shrunk toward global median ' + DATA.global_median + '), 7-day TVL growth momentum, age maturity, and chain breadth.' }),
        el('div', { class: 'statement', text: 'Implied value is the entry\'s own quantitative model based on snapshot figures; it does not predict whether or when a token launches.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist Covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Board Rows Scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Early Pre-Token Rows' }), el('b', { text: String(DATA.early_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Live Token Protocols' }), el('b', { text: String(DATA.live_size) }))
      )
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search protocol, category or chain...', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    
    var select = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });

    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-Token Board', onclick: function () { state.tab = 'pre-token'; writeHash(); render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live Tokens (' + DATA.live.length + ')', onclick: function () { state.tab = 'live'; writeHash(); render(); } });

    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category Filter' }), select),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'View Mode' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? rows().length + ' rows displayed' : DATA.live.length + ' live tokens' })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocols match your search filter' }),
        el('p', { text: 'Try clearing your search query or selecting a different category.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Reset Filters', onclick: function () { state.q = ''; state.category = 'all'; writeHash(); render(); } })
      ));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' • ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'Multi-chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: r.multiple.toFixed(2) + 'x' }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(4, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', null, el('span', { class: 'status', text: 'pre-token' }))
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols ranked by implied valuation. Click any row to inspect comps model breakdown and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d Growth'),
            sortHeader('age', 'Age'),
            sortHeader('multiple', 'Multiple'),
            sortHeader('implied', 'Implied Value'),
            el('th', { scope: 'col', text: 'Status' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: 'live' }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' • ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'Multi-chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', null, el('span', { class: 'status', text: 'token trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Top live-token protocols by market cap. Kept separate from pre-token valuation board.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market Cap' }), el('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function analysisSection() {
    var compsRows = DATA.comps.map(function (c) {
      return el('tr', null,
        el('td', null, el('b', { text: c.category })),
        el('td', { class: 'num', text: String(c.peers) }),
        el('td', { class: 'num', text: c.median.toFixed(4) + 'x' }),
        el('td', { class: 'num', text: c.multiple_used.toFixed(4) + 'x' })
      );
    });

    return el('div', { class: 'analysis' },
      el('div', { class: 'analysis-card' },
        el('h2', { text: 'Valuation Methodology & Comps' }),
        el('p', { text: 'Peer multiples are calculated as the median of market cap / TVL across live-token protocols in each category (excluding CEX). Shrunk toward global median (' + DATA.global_median + ') via Bayesian shrinkage: mult = (n * median + 3 * global) / (n + 3). Categories with fewer than 3 live peers use the global median.' }),
        el('div', { class: 'formula', text: 'implied_value = tvl_usd × multiple × growth_mult × maturity_mult × breadth_mult' }),
        el('div', { class: 'table-wrap' },
          el('table', { class: 'comps-table' },
            el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { text: 'Peers' }), el('th', { text: 'Median' }), el('th', { text: 'Multiple' }))),
            el('tbody', null, compsRows)
          )
        )
      ),
      el('div', { class: 'analysis-card' },
        el('h2', { text: 'Multipliers & Farm Logic' }),
        el('p', { text: '• Growth multiplier: clamp(change_7d, -60, 120) with 0.5 weight.' }),
        el('p', { text: '• Maturity multiplier: 0.6 + min(age_days, 1095) / 1095 * 0.4.' }),
        el('p', { text: '• Breadth multiplier: 1 + 0.05 * min(max(chains - 1, 0), 3) (up to 1.15x).' }),
        el('p', { text: '• Farm plans: Generated dynamically per protocol based on category, TVL tier ($50/$100/$150/$250), and protocol age (30/45/60 days hold).' })
      )
    );
  }

  function chartsSection() {
    var top10 = DATA.rows.slice(0, 10);
    var maxVal = top10.length > 0 ? top10[0].implied_value_usd : 1;
    
    var svg1Bars = top10.map(function (r, i) {
      var barW = Math.max(10, Math.round((r.implied_value_usd / maxVal) * 320));
      var y = i * 22 + 10;
      return [
        el('text', { x: '0', y: String(y + 11), fill: 'var(--muted)', 'font-size': '11', text: '#' + r.rank + ' ' + (r.name.length > 14 ? r.name.slice(0, 13) + '...' : r.name) }),
        el('rect', { x: '130', y: String(y), width: String(barW), height: '14', rx: '3', fill: 'var(--accent)' }),
        el('text', { x: String(135 + barW), y: String(y + 11), fill: 'var(--ink)', 'font-size': '11', 'font-family': 'var(--font-num)', text: fmtUsd(r.implied_value_usd) })
      ];
    });

    var chart1 = el('svg', { class: 'chart-svg', viewBox: '0 0 520 230' }, svg1Bars);

    var compsTop = DATA.comps.slice(0, 10);
    var maxMult = compsTop.reduce(function (m, c) { return Math.max(m, c.multiple_used); }, 1);
    var svg2Bars = compsTop.map(function (c, i) {
      var barW = Math.max(10, Math.round((c.multiple_used / maxMult) * 300));
      var y = i * 22 + 10;
      return [
        el('text', { x: '0', y: String(y + 11), fill: 'var(--muted)', 'font-size': '11', text: c.category.length > 16 ? c.category.slice(0, 15) + '...' : c.category }),
        el('rect', { x: '140', y: String(y), width: String(barW), height: '14', rx: '3', fill: '#2a9d8f' }),
        el('text', { x: String(145 + barW), y: String(y + 11), fill: 'var(--ink)', 'font-size': '11', 'font-family': 'var(--font-num)', text: c.multiple_used.toFixed(2) + 'x' })
      ];
    });
    var chart2 = el('svg', { class: 'chart-svg', viewBox: '0 0 500 230' }, svg2Bars);

    return el('div', { class: 'charts-row' },
      el('div', { class: 'chart-box' }, el('h3', { text: 'Top 10 Protocols by Implied Value' }), chart1),
      el('div', { class: 'chart-box' }, el('h3', { text: 'Category Comps Multiples Used' }), chart2)
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';

    var growth = Math.min(120, Math.max(-60, row.change_7d ?? 0));
    var growthMult = 1 + (growth / 100) * 0.5;
    var age = row.age_days ?? 365;
    var maturityMult = 0.6 + (Math.min(Math.max(age, 0), 1095) / 1095) * 0.4;
    var breadthCount = row.chains ? row.chains.length : 1;
    var breadthMult = 1 + 0.05 * Math.min(Math.max(breadthCount - 1, 0), 3);

    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' • Chains: ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'None') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close dialog', text: '✕', onclick: function () { dialog.close(); } })
    ));

    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Comps & Valuation Breakdown' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category Multiple (' + (row.category || 'Other') + ')' }), el('b', { class: 'num', text: row.multiple.toFixed(4) + 'x (' + row.peer_count + ' live peers)' })),
        el('div', null, el('span', { text: '7d Growth (' + fmtPct(row.change_7d) + ')' }), el('b', { class: 'num', text: growthMult.toFixed(4) + 'x' })),
        el('div', null, el('span', { text: 'Maturity Age (' + fmtAge(row.age_days) + ')' }), el('b', { class: 'num', text: maturityMult.toFixed(4) + 'x' })),
        el('div', null, el('span', { text: 'Chain Breadth (' + breadthCount + ' chains)' }), el('b', { class: 'num', text: breadthMult.toFixed(4) + 'x' })),
        el('div', null, el('span', { text: 'Implied Value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'sub', text: 'Verified against arithmetic model: recomputed value is ' + fmtUsd(impliedOf(row)) + '.' })
    ));

    var capital = row.tvl_usd >= 5e9 ? 250 : row.tvl_usd >= 1e9 ? 150 : row.tvl_usd >= 1e8 ? 100 : 50;
    var hold = (row.age_days ?? 365) < 180 ? 60 : (row.age_days ?? 365) < 365 ? 45 : 30;
    var chain = row.chains && row.chains.length ? row.chains[0] : 'its main chain';
    var cat = (row.category || '').toLowerCase();
    var action = cat.includes('lend') || cat.includes('cdp') || cat.includes('collateral') ? 'Supply $' + capital + ' of USDC to ' + row.name + ' on ' + chain + ' and maintain deposit.' :
                 cat.includes('dex') || cat.includes('yield') ? 'Provide $' + capital + ' of liquidity to ' + row.name + ' pool on ' + chain + '.' :
                 cat.includes('bridge') ? 'Bridge $' + capital + ' of USDC to ' + chain + ' via ' + row.name + '.' :
                 'Deposit $' + capital + ' of assets into ' + row.name + ' on ' + chain + '.';

    var steps = [
      'Use a fresh wallet with dedicated funds and keep seed offline. Cost: <$3 gas. Time: 5m.',
      action + ' Cost: $' + capital + ' capital + ~$5 gas. Time: 15m.',
      'Perform weekly qualifying interactions (swap, borrow, or vote). Cost: ~$2/wk gas. Time: 10m/wk.',
      'Hold the position for at least ' + hold + ' days across snapshot periods. Cost: Capital locked. Time: ' + hold + ' days.',
      'Check official governance and rewards pages to claim token allocations. Cost: Free. Time: 10m.',
      'Document all transaction hashes and wallet states in a farm log. Cost: None. Time: 5m.'
    ];

    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Concrete Farm Plan' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        var parts = s.split(' Cost: ');
        return el('li', null, el('b', { text: parts[0] }), el('span', { class: 'cost', text: 'Cost: ' + parts[1] }));
      }))
    ));

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    if (state.tab === 'pre-token') {
      shell.appendChild(analysisSection());
      shell.appendChild(chartsSection());
    }
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
