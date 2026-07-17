/* guia-meu-financeiro.js v4 — Blog Design */
(function () {
  'use strict';

  var API  = '/api';
  var auth = new Auth();
  function tok() { return auth.getTokenFromStorage(); }
  function hdr() { return { Authorization: 'Bearer ' + tok() }; }

  var STATUS = {
    pago:      { label: 'Pago',      cls: 'pago',      dot: 'paid',      icon: '✓' },
    pendente:  { label: 'Pendente',  cls: 'pendente',  dot: 'pending',   icon: '○' },
    agendado:  { label: 'Agendado',  cls: 'agendado',  dot: 'scheduled', icon: '◷' },
    falhou:    { label: 'Falhou',    cls: 'falhou',    dot: 'failed',    icon: '✕' }
  };
  var METODO = { card: 'Cartão', pix: 'PIX', boleto: 'Boleto' };

  /* ── Helpers ─────────────────────────────────────────── */
  function fmt(v) {
    return 'R$ ' + parseFloat(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtDate(s) {
    if (!s) return '—';
    var d = new Date(s);
    return isNaN(d) ? '—' : d.toLocaleDateString('pt-BR');
  }

  function svgIcon(path, opts) {
    opts = opts || '';
    return '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" ' + opts + '><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="' + path + '"/></svg>';
  }

  function toast(title, msg, type) {
    var c = document.getElementById('mfToastContainer');
    if (!c) return;
    var icons = {
      success: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
      error:   'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z',
      info:    'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
    };
    var t = document.createElement('div');
    t.className = 'mf-toast ' + (type || 'info');
    t.innerHTML =
      '<div class="mf-toast-icon">' + svgIcon(icons[type] || icons.info) + '</div>' +
      '<div class="mf-toast-body"><p class="mf-toast-title">' + esc(title) + '</p>' +
        (msg ? '<p class="mf-toast-msg">' + esc(msg) + '</p>' : '') +
      '</div>' +
      '<button class="mf-toast-close" aria-label="Fechar">' + svgIcon('M6 18L18 6M6 6l12 12') + '</button>';
    t.querySelector('.mf-toast-close').onclick = function () { dismiss(t); };
    c.appendChild(t);
    var timer = setTimeout(function () { dismiss(t); }, 4500);
    t._timer = timer;
    function dismiss(el) {
      clearTimeout(el._timer);
      el.classList.add('hiding');
      el.addEventListener('animationend', function () { el.remove(); }, { once: true });
    }
  }

  /* ── State ───────────────────────────────────────────── */
  var allTxns = [], filteredTxns = [], page = 1, PAGE_SIZE = 8, chart = null;

  /* ── DOM ─────────────────────────────────────────────── */
  var elSaldo, elMes, elAno, elRepasseData, elRepasseVal;
  var elList, elBody, elFoot, elFilter, elCount;
  var elExport, elExportHero;

  function initRefs() {
    elSaldo       = document.getElementById('kpiSaldo');
    elMes         = document.getElementById('kpiMes');
    elAno         = document.getElementById('kpiAno');
    elRepasseData = document.getElementById('kpiRepasseData');
    elRepasseVal  = document.getElementById('kpiRepasseVal');
    elList        = document.getElementById('mfRepassesList');
    elBody        = document.getElementById('mfTableBody');
    elFoot        = document.getElementById('mfTableFoot');
    elFilter      = document.getElementById('mfFilterStatus');
    elCount       = document.getElementById('mfCount');
    elExport      = document.getElementById('mfExportBtn');
    elExportHero  = document.getElementById('mfExportBtnHero');
  }

  /* ── Load ────────────────────────────────────────────── */
  function load() {
    showSkeleton();
    fetch(API + '/guia/financeiro', { headers: hdr() })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.error) { toast('Erro', data.error, 'error'); return; }
        renderKpis(data);
        renderSide(data.transacoes || []);
        renderChart(data.chartLabels || [], data.chartData || []);
        allTxns = data.transacoes || [];
        filteredTxns = allTxns.slice();
        page = 1;
        renderTable();
      })
      .catch(function () { toast('Conexão', 'Falha ao conectar ao servidor.', 'error'); });
  }

  /* ── Skeleton ────────────────────────────────────────── */
  function showSkeleton() {
    if (!elBody) return;
    var skels = '';
    for (var i = 0; i < 3; i++) {
      skels += '<div class="mf-skel-card">' +
        '<div class="mf-skeleton mf-skel-line w-80"></div>' +
        '<div class="mf-skeleton mf-skel-line w-full"></div>' +
        '<div class="mf-skeleton mf-skel-line w-60"></div>' +
      '</div>';
    }
    elBody.innerHTML = '<div class="mf-txn-list">' + skels + '</div>';
  }

  /* ── KPIs ────────────────────────────────────────────── */
  function renderKpis(data) {
    var now = new Date(), m = now.getMonth(), y = now.getFullYear();
    var saldo = 0, mes = 0, ano = 0, nextDate = null, nextVal = 0;

    (data.transacoes || []).forEach(function (t) {
      var liq = parseFloat(t.valor_liquido_guia || 0);
      if (t.status_repasse === 'pendente' || t.status_repasse === 'agendado') {
        saldo += liq;
        if (t.status_repasse === 'agendado' && t.data_repasse_realizado) {
          var d = new Date(t.data_repasse_realizado);
          if (!nextDate || d < nextDate) { nextDate = d; nextVal = liq; }
        }
      }
      if (t.status_repasse === 'pago' && t.data_repasse_realizado) {
        var dp = new Date(t.data_repasse_realizado);
        if (dp.getFullYear() === y) { ano += liq; if (dp.getMonth() === m) mes += liq; }
      }
    });

    if (elSaldo)       elSaldo.textContent       = fmt(saldo);
    if (elMes)         elMes.textContent         = fmt(mes);
    if (elAno)         elAno.textContent         = fmt(ano);
    if (elRepasseData) elRepasseData.textContent = nextDate ? fmtDate(nextDate) : '—';
    if (elRepasseVal)  elRepasseVal.textContent  = nextDate ? 'Próximo · ' + fmt(nextVal) : 'Próximo repasse';
  }

  /* ── Side panel ──────────────────────────────────────── */
  function renderSide(txns) {
    if (!elList) return;
    var recent = txns.slice(0, 6);
    if (!recent.length) {
      elList.innerHTML = '<li style="padding:1.25rem;text-align:center;font-family:var(--mf-font-ui);font-size:.82rem;color:var(--mf-text-muted);">Nenhum repasse ainda</li>';
      return;
    }
    elList.innerHTML = recent.map(function (t, i) {
      var st = STATUS[t.status_repasse] || { label: t.status_repasse, cls: 'pendente', dot: 'pending', icon: '○' };
      var cliente = t.cliente ? esc(t.cliente.split(' ')[0]) : '';
      var dt = fmtDate(t.data_repasse_realizado || t.created_at);
      return '<li class="mf-repasse-item" style="animation-delay:' + (i * 50) + 'ms">' +
        '<div class="mf-repasse-dot ' + st.dot + '">' + st.icon + '</div>' +
        '<div class="mf-repasse-info">' +
          '<p class="mf-repasse-tour">' + esc(t.passeio || t.passeio_nome || '—') + '</p>' +
          '<p class="mf-repasse-meta">' + dt + (cliente ? ' · ' + cliente : '') + '</p>' +
        '</div>' +
        '<div class="mf-repasse-right">' +
          '<span class="mf-repasse-val">' + fmt(t.valor_liquido_guia) + '</span>' +
          '<span class="mf-badge ' + st.cls + '">' + st.label + '</span>' +
        '</div>' +
      '</li>';
    }).join('');
  }

  /* ── Chart ───────────────────────────────────────────── */
  function renderChart(labels, vals) {
    var canvas = document.getElementById('mfEarningsChart');
    if (!canvas) return;
    if (chart) { chart.destroy(); chart = null; }

    chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Líquido (R$)',
          data: vals,
          backgroundColor: function (ctx) {
            var c = ctx.chart, ca = c.chartArea;
            if (!ca) return '#2D6A4F';
            var g = c.ctx.createLinearGradient(0, ca.top, 0, ca.bottom);
            g.addColorStop(0, '#1B4332');
            g.addColorStop(1, 'rgba(82,183,136,0.4)');
            return g;
          },
          hoverBackgroundColor: '#40916C',
          borderRadius: 5,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1B4332',
            titleFont: { family: 'Poppins', size: 11 },
            bodyFont:  { family: 'Poppins', size: 13 },
            padding: 10,
            callbacks: { label: function (ctx) { return ' ' + fmt(ctx.parsed.y); } }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { font: { family: 'Poppins', size: 10 }, color: '#6b8070' }
          },
          y: {
            grid: { color: 'rgba(221,232,226,0.6)', drawBorder: false },
            border: { display: false },
            ticks: {
              font: { family: 'Poppins', size: 10 },
              color: '#6b8070',
              callback: function (v) {
                if (v >= 1000) return 'R$' + (v / 1000).toFixed(0) + 'k';
                return 'R$' + v.toLocaleString('pt-BR');
              }
            }
          }
        }
      }
    });
  }

  /* ── Filter ──────────────────────────────────────────── */
  function applyFilter() {
    var status = elFilter ? elFilter.value : '';
    filteredTxns = status
      ? allTxns.filter(function (t) { return t.status_repasse === status; })
      : allTxns.slice();
    page = 1;
    renderTable();
  }

  /* ── Table ───────────────────────────────────────────── */
  function renderTable() {
    if (!elBody) return;

    if (!filteredTxns.length) {
      elBody.innerHTML =
        '<div class="mf-empty">' +
        '<div class="mf-empty-icon">' + svgIcon('M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z') + '</div>' +
        '<h3 class="mf-empty-title">Nenhum repasse encontrado</h3>' +
        '<p class="mf-empty-text">Quando você receber repasses, eles aparecerão aqui.</p>' +
        '</div>';
      if (elFoot)  elFoot.innerHTML  = '';
      if (elCount) elCount.textContent = '';
      return;
    }

    if (elCount) elCount.textContent = filteredTxns.length + ' repasse' + (filteredTxns.length !== 1 ? 's' : '');

    var start = (page - 1) * PAGE_SIZE;
    var slice = filteredTxns.slice(start, start + PAGE_SIZE);

    elBody.innerHTML = '<div class="mf-txn-list">' + slice.map(function (t, i) {
      var st      = STATUS[t.status_repasse] || { label: t.status_repasse, cls: 'pendente', dot: 'pending' };
      var bruto   = fmt(t.valor_bruto);
      var liq     = fmt(t.valor_liquido_guia);
      var pct     = parseFloat(t.percentualComissao || t.percentual_comissao_aplicado || 0).toFixed(0);
      var dtP     = fmtDate(t.data_passeio || t.created_at);
      var dtR     = fmtDate(t.data_repasse_realizado);
      var metodo  = METODO[t.metodo_pagamento] || (t.metodo_pagamento || '—');
      var cliente = esc(t.cliente || '—');
      var passeio = esc(t.passeio || t.passeio_nome || '—');
      var codigo  = esc(t.reserva_codigo || ('#' + (t.reserva_id || t.id)));
      var delay   = i * 45;

      return '<div class="mf-txn-card" style="animation-delay:' + delay + 'ms">' +
        '<div class="mf-txn-head">' +
          '<span class="mf-txn-code">' + codigo + '</span>' +
          '<span class="mf-badge ' + st.cls + '">' + st.label + '</span>' +
          '<span class="mf-txn-head-spacer"></span>' +
          '<span class="mf-txn-repasse-date">' +
            svgIcon('M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z') +
            (dtR !== '—' ? 'Repasse: ' + dtR : 'Repasse não realizado') +
          '</span>' +
        '</div>' +
        '<div class="mf-txn-body">' +
          '<h3 class="mf-txn-tour">' + passeio + '</h3>' +
          '<div class="mf-txn-meta">' +
            '<span class="mf-txn-meta-item">' +
              svgIcon('M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z') +
              cliente +
            '</span>' +
            '<span class="mf-txn-meta-sep">·</span>' +
            '<span class="mf-txn-meta-item">' +
              svgIcon('M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z') +
              'Passeio: ' + dtP +
            '</span>' +
            '<span class="mf-txn-meta-sep">·</span>' +
            '<span class="mf-txn-meta-item">' +
              svgIcon('M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z') +
              metodo +
            '</span>' +
          '</div>' +
        '</div>' +
        '<div class="mf-txn-foot">' +
          '<div class="mf-txn-values">' +
            '<span class="mf-txn-net">' + liq + ' <small style="font-size:.65em;font-weight:500;color:var(--mf-text-muted)">líquido</small></span>' +
            '<div class="mf-txn-gross-row">' +
              bruto + ' bruto &nbsp;·&nbsp; -' + pct + '% comissão' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';

    renderPagination();
  }

  /* ── Pagination ──────────────────────────────────────── */
  function renderPagination() {
    if (!elFoot) return;
    var total = filteredTxns.length;
    var pages = Math.ceil(total / PAGE_SIZE);
    if (pages <= 1) { elFoot.innerHTML = ''; return; }

    var prevBtn = '<button class="mf-page-btn" data-p="' + Math.max(1, page - 1) + '"' + (page === 1 ? ' disabled' : '') + '>' +
      '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>' +
    '</button>';

    var pagesBtns = '';
    for (var p = 1; p <= pages; p++) {
      if (pages > 7 && p > 2 && p < pages - 1 && Math.abs(p - page) > 1) {
        if (p === 3 || p === pages - 2) pagesBtns += '<span class="mf-page-dots">&hellip;</span>';
        continue;
      }
      pagesBtns += '<button class="mf-page-btn' + (p === page ? ' active' : '') + '" data-p="' + p + '">' + p + '</button>';
    }

    var nextBtn = '<button class="mf-page-btn" data-p="' + Math.min(pages, page + 1) + '"' + (page === pages ? ' disabled' : '') + '>' +
      '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>' +
    '</button>';

    elFoot.innerHTML = prevBtn + pagesBtns + nextBtn;
    elFoot.querySelectorAll('.mf-page-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pg = parseInt(btn.getAttribute('data-p'), 10);
        if (!isNaN(pg) && pg !== page) {
          page = pg;
          renderTable();
          var sec = document.getElementById('mfTxnSection');
          if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  /* ── CSV Export ──────────────────────────────────────── */
  function exportCsv() {
    if (!allTxns.length) { toast('CSV', 'Nenhum dado para exportar.', 'info'); return; }
    var rows = [['Reserva', 'Passeio', 'Cliente', 'Data Passeio', 'Data Repasse', 'Bruto', 'Comissao %', 'Liquido', 'Metodo', 'Status']];
    allTxns.forEach(function (t) {
      rows.push([
        t.reserva_codigo || ('#' + (t.reserva_id || t.id)),
        t.passeio || t.passeio_nome || '',
        t.cliente || '',
        fmtDate(t.data_passeio || t.created_at),
        fmtDate(t.data_repasse_realizado),
        parseFloat(t.valor_bruto || 0).toFixed(2),
        parseFloat(t.percentualComissao || t.percentual_comissao_aplicado || 0).toFixed(1),
        parseFloat(t.valor_liquido_guia || 0).toFixed(2),
        METODO[t.metodo_pagamento] || (t.metodo_pagamento || ''),
        t.status_repasse || ''
      ]);
    });
    var csv = rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    var url  = URL.createObjectURL(blob);
    var a    = document.createElement('a');
    a.href = url;
    a.download = 'financeiro-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast('CSV exportado', allTxns.length + ' registros exportados com sucesso.', 'success');
  }

  /* ── Init ────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', function () {
    initRefs();
    load();
    if (elFilter)      elFilter.addEventListener('change', applyFilter);
    if (elExport)      elExport.addEventListener('click', exportCsv);
    if (elExportHero)  elExportHero.addEventListener('click', exportCsv);
  });
})();
