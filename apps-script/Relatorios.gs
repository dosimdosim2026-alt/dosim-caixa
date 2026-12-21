/**
 * RELATÓRIOS: resultado do período (com comparação), categorias e o RMRB do MEI com o limite anual.
 * Tudo em regime de caixa: só entra o que está pago, na data em que o dinheiro entrou ou saiu.
 */
function relIsoAdd_(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function relUltimoDia_(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function relR2_(n) { return Math.round(n * 100) / 100; }

/** Período pedido e o período imediatamente anterior, do mesmo tamanho (mês, ano ou intervalo). */
function relFaixa_(p) {
  const hoje = dataValida_(p.hoje) ? p.hoje : hojeISO_();
  if (p.periodo === 'ano') {
    const y = /^\d{4}$/.test(String(p.ref)) ? +p.ref : +hoje.slice(0, 4);
    return { periodo: 'ano', de: y + '-01-01', ate: y + '-12-31', de0: (y - 1) + '-01-01', ate0: (y - 1) + '-12-31' };
  }
  if (p.periodo === 'intervalo') {
    if (!dataValida_(p.de) || !dataValida_(p.ate) || p.de > p.ate) throw new Error('Informe um intervalo válido.');
    const dias = Math.round((Date.parse(p.ate) - Date.parse(p.de)) / 86400000) + 1, ate0 = relIsoAdd_(p.de, -1);
    return { periodo: 'intervalo', de: p.de, ate: p.ate, de0: relIsoAdd_(ate0, -(dias - 1)), ate0: ate0 };
  }
  const ref = /^\d{4}-\d{2}$/.test(String(p.ref)) ? String(p.ref) : hoje.slice(0, 7), y = +ref.slice(0, 4), m = +ref.slice(5, 7);
  const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1, pad = function (n) { return (n < 10 ? '0' : '') + n; };
  return { periodo: 'mes', de: ref + '-01', ate: ref + '-' + pad(relUltimoDia_(y, m)), de0: py + '-' + pad(pm) + '-01', ate0: py + '-' + pad(pm) + '-' + pad(relUltimoDia_(py, pm)) };
}

/** Lançamentos pagos (com a taxa de entrega dobrada na venda), com a data de caixa. */
function relPagos_() {
  return agruparTaxas_(Db.list('lancamentos')).filter(function (r) { return r.status === 'pago'; }).map(function (r) {
    return { r: r, k: dataCaixa_(r), v: Number(r.valor) + Number(r.taxa || 0) };
  });
}

function relTotais_(pagos, de, ate) {
  const t = { entradas: 0, saidas: 0, saldo: 0, vendas: 0, ticket: 0 }, vistos = {};
  pagos.forEach(function (x) {
    if (x.k < de || x.k > ate) return;
    if (x.r.tipo === 'entrada') { t.entradas += x.v; const k = x.r.pedido_id || x.r.id; if (!vistos[k]) { vistos[k] = 1; t.vendas++; } }
    else t.saidas += x.v;
  });
  t.entradas = relR2_(t.entradas); t.saidas = relR2_(t.saidas); t.saldo = relR2_(t.entradas - t.saidas);
  t.ticket = t.vendas ? relR2_(t.entradas / t.vendas) : 0;
  return t;
}

function relCategorias_(pagos, tipo, f) {
  const nomes = {}; Db.list('categorias').forEach(function (c) { nomes[c.id] = c.nome; });
  const soma = function (de, ate) {
    const o = {}; pagos.forEach(function (x) { if (x.r.tipo === tipo && x.k >= de && x.k <= ate) o[x.r.categoria_id] = (o[x.r.categoria_id] || 0) + x.v; }); return o;
  };
  const a = soma(f.de, f.ate), b = soma(f.de0, f.ate0);
  const total = Object.keys(a).reduce(function (t, k) { return t + a[k]; }, 0);
  return Object.keys(a).map(function (id) {
    const ant = b[id] || 0;
    return { id: id, nome: nomes[id] || 'Sem categoria', valor: relR2_(a[id]), pct: total ? Math.round(a[id] / total * 1000) / 10 : 0, anterior: relR2_(ant), variacao: ant > 0 ? Math.round((a[id] - ant) / ant * 1000) / 10 : null };
  }).sort(function (x, y) { return y.valor - x.valor; });
}

function relatoriosRoutes_() {
  return {
    /** Resultado do período + comparação + série dos 12 meses do ano + categorias. */
    'relatorios.resultado': function (p) {
      const f = relFaixa_(p), pagos = relPagos_(), y = f.ate.slice(0, 4), serie = [];
      for (let m = 1; m <= 12; m++) {
        const mm = (m < 10 ? '0' : '') + m, de = y + '-' + mm + '-01', ate = y + '-' + mm + '-' + relUltimoDia_(+y, m);
        const t = relTotais_(pagos, de, ate); serie.push({ mes: mm, entradas: t.entradas, saidas: t.saidas });
      }
      return { faixa: f, atual: relTotais_(pagos, f.de, f.ate), anterior: relTotais_(pagos, f.de0, f.ate0), serie: serie, ano: y,
               cat_entrada: relCategorias_(pagos, 'entrada', f), cat_saida: relCategorias_(pagos, 'saida', f) };
    },

    /**
     * RMRB do ano: por mês, receita bruta recebida em comércio/indústria e serviços, com e sem nota fiscal;
     * acumulado e % do limite configurado; notas de compra (saídas com número de nota).
     */
    'relatorios.mei': function (p) {
      const hoje = dataValida_(p.hoje) ? p.hoje : hojeISO_(), ano = /^\d{4}$/.test(String(p.ano)) ? String(p.ano) : hoje.slice(0, 4);
      const cfg = settingsGet_(), lim = Number(cfg.mei_limite), limite = cfg.mei_limite !== '' && lim > 0 ? lim : null;
      const meses = [], pagos = relPagos_().filter(function (x) { return x.k.slice(0, 4) === ano; });
      let acum = 0;
      const natCat = {}; Db.list('categorias').forEach(function (c) { natCat[c.id] = c.natureza || ''; });
      for (let m = 1; m <= 12; m++) {
        const mm = (m < 10 ? '0' : '') + m, o = { mes: ano + '-' + mm, prod_sem: 0, serv_sem: 0, prod_com: 0, serv_com: 0, sem_class: 0, total: 0, acumulado: 0, pct: null, compras_qtd: 0, compras_valor: 0 };
        pagos.forEach(function (x) {
          if (x.k.slice(5, 7) !== mm) return;
          if (x.r.tipo === 'entrada') {
            const nat = x.r.natureza || natCat[x.r.categoria_id];   // lançamentos antigos herdam da categoria
            const k = nat === 'produto' && x.r.nf === 'nao' ? 'prod_sem' : nat === 'servico' && x.r.nf === 'nao' ? 'serv_sem'
              : nat === 'produto' && x.r.nf === 'sim' ? 'prod_com' : nat === 'servico' && x.r.nf === 'sim' ? 'serv_com' : 'sem_class';
            o[k] += x.v; o.total += x.v;
          } else if (String(x.r.nf_numero || '').trim()) { o.compras_qtd++; o.compras_valor += x.v; }
        });
        ['prod_sem', 'serv_sem', 'prod_com', 'serv_com', 'sem_class', 'total', 'compras_valor'].forEach(function (k) { o[k] = relR2_(o[k]); });
        acum += o.total; o.acumulado = relR2_(acum); o.pct = limite ? Math.round(acum / limite * 1000) / 10 : null;
        meses.push(o);
      }
      const decorridos = ano === hoje.slice(0, 4) ? +hoje.slice(5, 7) : 12, media = decorridos ? relR2_(acum / decorridos) : 0;
      return { ano: ano, ativo: cfg.mei_ativo === '1', limite: limite, meses: meses, total_ano: relR2_(acum), pct: limite ? Math.round(acum / limite * 1000) / 10 : null,
               restante: limite ? relR2_(limite - acum) : null, media_mensal: media, projecao: relR2_(media * 12),
               sem_classificar: relR2_(meses.reduce(function (t, o) { return t + o.sem_class; }, 0)) };
    }
  };
}
