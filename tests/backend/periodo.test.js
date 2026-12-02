'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const montar = () => {
  const b = loadBackend(), v = b.cat('Vendas', 'entrada'), i = b.cat('Insumos', 'saida');
  const add = (o) => b.call('lancamentos.save', Object.assign({ tipo: 'entrada', valor: 10, forma: 'pix', status: 'pago', categoria_id: v.id }, o));
  add({ data: '2026-11-01', data_pagamento: '2026-11-01', valor: 100, descricao: 'Bolo' });
  add({ data: '2026-11-10', data_pagamento: '2026-11-10', valor: 50, descricao: 'Pão' });
  add({ data: '2026-11-20', status: 'pendente', vencimento: '2026-12-05', valor: 70, descricao: 'Bolo' });
  add({ data: '2026-11-15', data_pagamento: '2026-11-15', tipo: 'saida', valor: 30, descricao: 'Farinha', categoria_id: i.id });
  add({ data: '2026-12-02', data_pagamento: '2026-12-02', valor: 40, descricao: 'Torta' });
  return b;
};
const sum = (b, de, ate, extra) => b.call('dashboard.summary', Object.assign({ periodo: 'intervalo', de, ate, hoje: '2026-12-10' }, extra));

describe('Lançamentos: filtro por intervalo (de / até, inclusivo)', () => {
  test('por data de caixa (padrão)', () => {
    const b = montar();
    assert.deepEqual(b.call('lancamentos.list', { de: '2026-11-10', ate: '2026-11-15' }).map(r => r.descricao).sort(), ['Farinha', 'Pão']);
  });
  test('por data da venda: a venda de 20/11 com vencimento em dezembro entra em novembro', () => {
    const b = montar();
    assert.deepEqual(b.call('lancamentos.list', { de: '2026-11-16', ate: '2026-11-30', por: 'venda' }).map(r => r.descricao), ['Bolo']);
    assert.equal(b.call('lancamentos.list', { de: '2026-12-01', ate: '2026-12-31' }).filter(r => r.descricao === 'Bolo').length, 1);   // caixa: vence em 05/12
  });
  test('só "de" ou só "até" também funcionam', () => {
    const b = montar();
    assert.equal(b.call('lancamentos.list', { de: '2026-12-01' }).length, 2); assert.equal(b.call('lancamentos.list', { ate: '2026-11-01' }).length, 1);
  });
});

describe('Painel: período personalizado (dashboard.summary periodo="intervalo")', () => {
  test('entradas, saídas e saldo só do intervalo (regime de caixa)', () => {
    const b = montar(), r = sum(b, '2026-11-01', '2026-11-30');
    assert.equal(r.entradas, 150); assert.equal(r.saidas, 30); assert.equal(r.saldo, 120); assert.equal(r.periodo, 'intervalo');
  });
  test('vendido x recebido e ranking seguem a data da venda dentro do intervalo', () => {
    const b = montar(), r = sum(b, '2026-11-01', '2026-11-30');
    assert.deepEqual([r.vendas.vendido, r.vendas.recebido, r.vendas.aReceber], [220, 150, 70]);
    assert.deepEqual(r.ranking.map(x => x.nome), ['Bolo', 'Pão']); assert.equal(r.ranking[0].unidades, 2);
  });
  test('série diária até 14 dias, semanal até 62 dias e mensal acima disso', () => {
    const b = montar();
    const d = sum(b, '2026-11-10', '2026-11-16').serie; assert.equal(d.length, 7); assert.equal(d[0].mes, '2026-11-10');
    const s = sum(b, '2026-11-01', '2026-12-10').serie; assert.equal(s.length, 6); assert.equal(s[0].mes, '2026-11-01'); assert.equal(s[1].mes, '2026-11-08');
    const m = sum(b, '2026-09-15', '2026-12-31').serie; assert.deepEqual(m.map(x => x.mes), ['2026-09', '2026-10', '2026-11', '2026-12']);
  });
  test('os pontos da série somam o total do intervalo (nada some nem duplica)', () => {
    const b = montar();
    for (const [de, ate] of [['2026-11-01', '2026-11-30'], ['2026-11-10', '2026-11-16'], ['2026-09-15', '2026-12-31']]) {
      const r = sum(b, de, ate), ent = r.serie.reduce((t, x) => t + x.entradas, 0), sai = r.serie.reduce((t, x) => t + x.saidas, 0);
      assert.equal(Math.round(ent * 100), Math.round(r.entradas * 100), `${de}..${ate}`); assert.equal(Math.round(sai * 100), Math.round(r.saidas * 100));
    }
  });
  test('validações: formato, de > até e mais de 1 ano', () => {
    const b = montar();
    assert.throws(() => sum(b, '2026-11-31', '2026-12-01'), /inválid/i); assert.throws(() => sum(b, '2026-12-05', '2026-12-01'), /anterior|depois/i);
    assert.throws(() => sum(b, '2025-01-01', '2026-12-31'), /1 ano|366/i);
    assert.throws(() => sum(b, undefined, '2026-12-31'), /inválid/i);
  });
  test('modos dia, mês e ano continuam iguais', () => {
    const b = montar();
    assert.equal(b.call('dashboard.summary', { periodo: 'mes', ref: '2026-11', hoje: '2026-12-10' }).entradas, 150);
    assert.equal(b.call('dashboard.summary', { periodo: 'ano', ref: '2026', hoje: '2026-12-10' }).entradas, 190);
  });
});
