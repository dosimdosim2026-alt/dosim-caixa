'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const memo = new WeakMap(), cat = (b, n, t) => { const m = memo.get(b) || memo.set(b, {}).get(b); return (m[n] = m[n] || b.cat(n, t)); };
const ent = (b, o) => b.lanc(Object.assign({ tipo: 'entrada', status: 'pago', categoria_id: cat(b, 'Vendas').id }, o));
const sai = (b, o) => b.lanc(Object.assign({ tipo: 'saida', status: 'pago', categoria_id: cat(b, 'Compras', 'saida').id }, o));

describe('REG-061 — Relatórios: resultado, comparação e categorias', () => {
  test('mês: soma só o pago, pela data do pagamento, e compara com o mês anterior', () => {
    const b = loadBackend();
    ent(b, { valor: 100, data: '2026-12-02', data_pagamento: '2026-12-03' }); ent(b, { valor: 50, data: '2026-12-10', status: 'pendente' });
    ent(b, { valor: 80, data: '2026-11-05' }); sai(b, { valor: 30, data: '2026-12-04' });
    const r = b.call('relatorios.resultado', { periodo: 'mes', ref: '2026-12' });
    assert.equal(r.atual.entradas, 100); assert.equal(r.atual.saidas, 30); assert.equal(r.atual.saldo, 70); assert.equal(r.anterior.entradas, 80);
    assert.equal(r.faixa.de0, '2026-11-01'); assert.equal(r.faixa.ate0, '2026-11-30');
    assert.equal(r.serie.length, 12); assert.equal(r.serie[11].entradas, 100); assert.equal(r.serie[10].entradas, 80);
  });
  test('ticket médio: venda com vários produtos e taxa conta como UMA venda', () => {
    const b = loadBackend();
    b.call('lancamentos.save_pedido', { tipo: 'entrada', status: 'pago', data: '2026-12-02', forma: 'pix', categoria_id: b.cat('Vendas').id, entrega_valor: 10,
      itens: [{ descricao: 'A', quantidade: 1, valor_unit: 50 }, { descricao: 'B', quantidade: 1, valor_unit: 40 }] });
    ent(b, { valor: 100, data: '2026-12-03' });
    const r = b.call('relatorios.resultado', { periodo: 'mes', ref: '2026-12' });
    assert.equal(r.atual.vendas, 2); assert.equal(r.atual.entradas, 200); assert.equal(r.atual.ticket, 100);
  });
  test('ano e intervalo: o anterior tem o mesmo tamanho', () => {
    const b = loadBackend();
    const a = b.call('relatorios.resultado', { periodo: 'ano', ref: '2026' }); assert.equal(a.faixa.de0, '2025-01-01');
    const i = b.call('relatorios.resultado', { periodo: 'intervalo', de: '2026-12-11', ate: '2026-12-20' }); assert.equal(i.faixa.de0, '2026-12-01'); assert.equal(i.faixa.ate0, '2026-12-10');
    assert.throws(() => b.call('relatorios.resultado', { periodo: 'intervalo', de: '2026-12-20', ate: '2026-12-11' }), /intervalo válido/);
  });
  test('categorias: ranking com % do total e variação sobre o período anterior', () => {
    const b = loadBackend(); const serv = cat(b, 'Serviços');
    ent(b, { valor: 300, data: '2026-12-02' }); ent(b, { valor: 100, data: '2026-12-02', categoria_id: serv.id }); ent(b, { valor: 200, data: '2026-11-02' });
    const r = b.call('relatorios.resultado', { periodo: 'mes', ref: '2026-12' });
    assert.deepEqual(r.cat_entrada.map(c => c.nome), ['Vendas', 'Serviços']); assert.equal(r.cat_entrada[0].pct, 75); assert.equal(r.cat_entrada[0].variacao, 50); assert.equal(r.cat_entrada[1].variacao, null);
  });
});

describe('REG-061 — RMRB do MEI e limite anual', () => {
  const cl = (b, natureza, nf, valor, data) => ent(b, { natureza, nf, valor, data });
  test('separa comércio/serviço com e sem nota, soma o mês e acumula no ano', () => {
    const b = loadBackend();
    ent(b, { valor: 30, data: '2026-12-04' });                               // sem classificação (lançada antes de ligar o controle MEI)
    b.call('settings.save', { mei_ativo: '1', mei_limite: '1000' });
    cl(b, 'produto', 'nao', 100, '2026-11-05'); cl(b, 'servico', 'nao', 50, '2026-12-01'); cl(b, 'produto', 'sim', 200, '2026-12-02'); cl(b, 'servico', 'sim', 70, '2026-12-03');
    const r = b.call('relatorios.mei', { ano: '2026', hoje: '2026-12-10' }), dez = r.meses[11];
    assert.equal(dez.prod_sem, 0); assert.equal(dez.serv_sem, 50); assert.equal(dez.prod_com, 200); assert.equal(dez.serv_com, 70); assert.equal(dez.sem_class, 30); assert.equal(dez.total, 350);
    assert.equal(r.meses[10].prod_sem, 100); assert.equal(dez.acumulado, 450); assert.equal(r.total_ano, 450);
    assert.equal(r.pct, 45); assert.equal(r.restante, 550); assert.equal(r.sem_classificar, 30);
  });
  test('sem limite informado não há percentual; média e projeção usam os meses decorridos', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    cl(b, 'produto', 'nao', 600, '2026-01-10'); cl(b, 'produto', 'nao', 600, '2026-02-10');
    const r = b.call('relatorios.mei', { ano: '2026', hoje: '2026-03-15' });
    assert.equal(r.limite, null); assert.equal(r.pct, null); assert.equal(r.media_mensal, 400); assert.equal(r.projecao, 4800);
  });
  test('só o pago conta, pela data do recebimento; taxa de entrega entra na venda', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    ent(b, { natureza: 'produto', nf: 'nao', valor: 100, data: '2026-12-01', status: 'pendente' });
    b.call('lancamentos.save_pedido', { tipo: 'entrada', status: 'pago', data: '2026-12-02', forma: 'pix', categoria_id: b.cat('Vendas').id, natureza: 'produto', nf: 'nao', entrega_valor: 10, itens: [{ descricao: 'A', quantidade: 1, valor_unit: 90 }] });
    assert.equal(b.call('relatorios.mei', { ano: '2026', hoje: '2026-12-10' }).meses[11].prod_sem, 100);
  });
  test('notas de compra: saídas com número da nota, no mês do pagamento', () => {
    const b = loadBackend();
    sai(b, { valor: 40, data: '2026-12-02', nf_numero: 'NF-1' }); sai(b, { valor: 60, data: '2026-12-05', nf_numero: '22' }); sai(b, { valor: 10, data: '2026-12-06' });
    const d = b.call('relatorios.mei', { ano: '2026', hoje: '2026-12-10' }).meses[11]; assert.equal(d.compras_qtd, 2); assert.equal(d.compras_valor, 100);
  });
});
