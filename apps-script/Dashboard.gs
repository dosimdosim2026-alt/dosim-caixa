/**
 * Indicadores do painel por período: dia, mês ou ano (fechamento).
 * Regime de caixa: o realizado (pago) conta no dia em que o pagamento foi feito (data_pagamento);
 * o pendente conta no vencimento (previsão). O radar de contas em aberto olha todos os meses.
 */
/** Produtos mais vendidos do período (pela data da venda): soma unidades e valor; ignora saídas e taxa de entrega. Venda antiga (sem quantidade) = 1 unidade. */
function rankingProdutos_(rows, ref) {
  const por = {};
  rows.forEach(function (r) {
    if (r.tipo !== 'entrada' || r.venda_id || !dentro_(r.data, ref)) return;
    const nome = String(r.descricao || '').trim(); if (!nome) return;
    const k = normalizar_(nome), q = Number(r.quantidade) > 0 ? Number(r.quantidade) : 1;
    const o = por[k] || (por[k] = { nome: nome, unidades: 0, valor: 0, vendas: 0 });
    o.unidades += q; o.valor += Number(r.valor); o.vendas += 1;
  });
  return Object.keys(por).map(function (k) { const o = por[k]; o.unidades = Math.round(o.unidades * 1000) / 1000; o.valor = Math.round(o.valor * 100) / 100; return o; })
    .sort(function (a, b) { return b.unidades - a.unidades || b.valor - a.valor; }).slice(0, 10);
}

/** Vendido × recebido do período (pela data da venda): vendido = toda entrada vendida (com a taxa de entrega); recebido = a parte já paga. */
function vendidoRecebido_(rows, ref) {
  let vendido = 0, recebido = 0;
  rows.forEach(function (r) {
    if (r.tipo !== 'entrada' || !dentro_(r.data, ref)) return;
    vendido += Number(r.valor); if (r.status === 'pago') recebido += Number(r.valor);
  });
  const a = function (n) { return Math.round(n * 100) / 100; };
  return { vendido: a(vendido), recebido: a(recebido), aReceber: a(vendido - recebido), pct: vendido > 0 ? Math.round(recebido / vendido * 1000) / 10 : 0 };
}

/** Valida o intervalo personalizado: datas reais, "de" não depois de "até", no máximo 366 dias. */
function faixaValida_(de, ate) {
  if (!dataValida_(de) || !dataValida_(ate)) throw new Error('Período inválido: informe as datas inicial e final.');
  if (de > ate) throw new Error('A data inicial não pode ser depois da final.');
  let n = 0, d = de; while (d < ate && n <= 366) { d = addDias_(d, 1); n++; }
  if (n > 365) throw new Error('Período máximo: 1 ano (366 dias).');
  return { de: de, ate: ate };
}

/** Pontos do gráfico de um intervalo: dias (até 14), semanas (até 62 dias) ou meses; cada ponto respeita os limites do intervalo. */
function serieIntervalo_(f) {
  let dias = 1, d = f.de; while (d < f.ate) { d = addDias_(d, 1); dias++; }
  const out = [], min = function (a, b) { return a < b ? a : b; }, max = function (a, b) { return a > b ? a : b; };
  if (dias <= 14) { for (let i = 0; i < dias; i++) { const x = addDias_(f.de, i); out.push({ mes: x, spec: { de: x, ate: x } }); } }
  else if (dias <= 62) { for (let s = f.de; s <= f.ate; s = addDias_(s, 7)) out.push({ mes: s, spec: { de: s, ate: min(addDias_(s, 6), f.ate) } }); }
  else {
    for (let m = f.de.slice(0, 7); m <= f.ate.slice(0, 7); m = addMeses_(m + '-01', 1).slice(0, 7))
      out.push({ mes: m, spec: { de: max(f.de, m + '-01'), ate: min(f.ate, m + '-31') } });
  }
  return out;
}

function dashboardRoutes_() {
  return {
    'dashboard.summary': function (p) {
      const periodo = ['dia', 'mes', 'ano', 'intervalo'].indexOf(p.periodo) > -1 ? p.periodo : 'mes';
      let ref = String(p.ref || p.mes || '');          // dia: aaaa-mm-dd | mes: aaaa-mm | ano: aaaa | intervalo: de/ate
      let faixa = null;
      if (periodo === 'intervalo') {
        faixa = faixaValida_(p.de, p.ate); ref = faixa; ref.toString = function () { return faixa.de + '..' + faixa.ate; };
      } else {
        const formato = { dia: /^\d{4}-\d{2}-\d{2}$/, mes: /^\d{4}-\d{2}$/, ano: /^\d{4}$/ }[periodo];
        if (!formato.test(ref) || (periodo === 'dia' && !dataValida_(ref))) throw new Error('Período inválido.');
      }

      const cats = {}, all = Db.list('lancamentos');
      Db.list('categorias').forEach(function (c) { cats[c.id] = c; });
      const sum = function (rows, tipo, st) {
        return rows.filter(function (r) { return r.tipo === tipo && (!st || r.status === st); })
          .reduce(function (s, r) { return s + Number(r.valor); }, 0);
      };
      const noPeriodo = function (r, chave) { return dentro_(dataCaixa_(r), chave); };
      const cur = all.filter(function (r) { return noPeriodo(r, ref); });
      const entradas = sum(cur, 'entrada', 'pago'), saidas = sum(cur, 'saida', 'pago');

      const porCat = {};
      cur.filter(function (r) { return r.tipo === 'saida' && r.status === 'pago'; })
        .forEach(function (r) { porCat[r.categoria_id] = (porCat[r.categoria_id] || 0) + Number(r.valor); });
      const porCategoria = Object.keys(porCat).map(function (id) {
        return { nome: cats[id] ? cats[id].nome : 'Sem categoria', cor: cats[id] ? cats[id].cor : '#94A3B8', total: porCat[id] };
      }).sort(function (a, b) { return b.total - a.total; }).slice(0, 6);

      // Série do gráfico: dia = últimos 7 dias | mês = últimos 6 meses | ano = os 12 meses do ano
      const chaves = [];
      if (periodo === 'intervalo') { serieIntervalo_(faixa).forEach(function (b) { chaves.push(b); }); }
      else if (periodo === 'dia') { for (let i = 6; i >= 0; i--) chaves.push(addDias_(ref, -i)); }
      else if (periodo === 'ano') { for (let m = 1; m <= 12; m++) chaves.push(ref + '-' + ('0' + m).slice(-2)); }
      else {
        const y = Number(ref.slice(0, 4)), m = Number(ref.slice(5, 7));
        for (let i = 5; i >= 0; i--) { const d = new Date(y, m - 1 - i, 1); chaves.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); }
      }
      const serie = chaves.map(function (k) {
        const spec = typeof k === 'object' ? k.spec : k, rows = all.filter(function (r) { return noPeriodo(r, spec); });
        return { mes: typeof k === 'object' ? k.mes : k, entradas: sum(rows, 'entrada', 'pago'), saidas: sum(rows, 'saida', 'pago') };
      });

      // Pendências por contato (todos os meses): a receber (vendas) x a pagar (compras)
      const pend = {};
      all.filter(function (r) { return r.status === 'pendente' && r.contato_nome; }).forEach(function (r) {
        const k = normalizar_(r.contato_nome);
        pend[k] = pend[k] || { nome: r.contato_nome, aReceber: 0, aPagar: 0 };
        if (r.tipo === 'entrada') pend[k].aReceber += Number(r.valor); else pend[k].aPagar += Number(r.valor);
      });
      const porContato = Object.keys(pend).map(function (k) { return pend[k]; })
        .sort(function (a, b) { return Math.abs(b.aReceber - b.aPagar) - Math.abs(a.aReceber - a.aPagar); }).slice(0, 8);

      // Radar: contas em aberto de TODOS os meses (pendentes), pela data de vencimento
      const hoje = dataValida_(p.hoje) ? p.hoje : hojeISO_(), em7 = addDias_(hoje, 7);
      const arred = function (n) { return Math.round(n * 100) / 100; };
      const total = function (rows) { return arred(rows.reduce(function (s, r) { return s + Number(r.valor); }, 0)); };
      const ctMap = {}; Db.list('contatos').forEach(function (c) { ctMap[c.id] = c; });
      const enriquecer = function (r) {
        return Object.assign({}, r, { venc: dataCaixa_(r), categoria: cats[r.categoria_id] ? cats[r.categoria_id].nome : '', contato: ctMap[r.contato_id] ? ctMap[r.contato_id].nome : r.contato_nome });
      };
      const radar = function (tipo) {
        const abertos = all.filter(function (r) { return r.tipo === tipo && r.status === 'pendente'; })
          .sort(function (a, b) { return String(dataCaixa_(a)).localeCompare(String(dataCaixa_(b))) || String(a.criado_em).localeCompare(String(b.criado_em)); });
        const vencidas = abertos.filter(function (r) { return dataCaixa_(r) < hoje; });
        const prox = abertos.filter(function (r) { return dataCaixa_(r) >= hoje && dataCaixa_(r) <= em7; });
        const qtd = function (rows) { return agruparTaxas_(rows).length; };     // venda + taxa de entrega = 1 conta
        return {
          total: total(abertos), qtd: qtd(abertos),
          vencidas: { qtd: qtd(vencidas), total: total(vencidas) },
          proximos7: { qtd: qtd(prox), total: total(prox) },
          itens: agruparTaxas_(abertos).slice(0, 8).map(enriquecer)
        };
      };

      // Período anterior (dia/mês/ano) para a variação dos indicadores; intervalo livre não tem comparação.
      let anterior = null;
      if (periodo !== 'intervalo') {
        const refAnt = periodo === 'dia' ? addDias_(ref, -1)
          : periodo === 'ano' ? String(Number(ref) - 1)
          : (function () { const d = new Date(Number(ref.slice(0, 4)), Number(ref.slice(5, 7)) - 2, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); })();
        const ant = all.filter(function (r) { return noPeriodo(r, refAnt); });
        const e = sum(ant, 'entrada', 'pago'), sd = sum(ant, 'saida', 'pago');
        anterior = { ref: refAnt, entradas: Math.round(e * 100) / 100, saidas: Math.round(sd * 100) / 100, saldo: Math.round((e - sd) * 100) / 100 };
      }

      const out = {
        anterior: anterior,
        periodo: periodo, ref: faixa ? faixa.de : ref, de: faixa ? faixa.de : undefined, ate: faixa ? faixa.ate : undefined, hoje: hoje,
        contasPagar: radar('saida'), contasReceber: radar('entrada'),
        porContato: porContato, entradas: arred(entradas), saidas: arred(saidas), saldo: arred(entradas - saidas),
        aReceber: sum(cur, 'entrada', 'pendente'), aPagar: sum(cur, 'saida', 'pendente'),
        porCategoria: porCategoria, serie: serie,
        ranking: rankingProdutos_(all, ref), vendas: vendidoRecebido_(all, ref)
      };
      if (periodo === 'dia') {                              // fechamento do dia: tudo que foi pago/recebido nele
        out.movimentos = agruparTaxas_(cur.filter(function (r) { return r.status === 'pago'; }))
          .sort(function (a, b) { return String(a.criado_em).localeCompare(String(b.criado_em)); }).map(enriquecer);
      }
      return out;
    }
  };
}
