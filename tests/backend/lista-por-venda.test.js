'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

describe('Lista por data da venda (por: "venda") — o vencimento não move a venda de mês/dia', () => {
  const novo = () => {
    const b = loadBackend(), v = b.cat('Vendas', 'entrada');
    const add = (x) => b.call('lancamentos.save', Object.assign({ tipo: 'entrada', valor: 10, categoria_id: v.id, forma: 'pix' }, x));
    add({ descricao: 'Bolo', data: '2026-11-30', status: 'pendente', vencimento: '2026-12-04' });
    add({ descricao: 'Pão', data: '2026-11-29', status: 'pago', data_pagamento: '2026-12-02' });
    return b;
  };
  test('venda feita dia 30/11 com vencimento 04/12 entra em novembro', () => {
    const b = novo();
    assert.deepEqual(b.call('lancamentos.list', { mes: '2026-11', por: 'venda' }).map(r => r.descricao), ['Bolo', 'Pão']);
    assert.equal(b.call('lancamentos.list', { mes: '2026-12', por: 'venda' }).length, 0);
  });
  test('ordena pela data da venda (mais recente primeiro)', () => {
    const b = novo(); assert.deepEqual(b.call('lancamentos.list', { por: 'venda' }).map(r => r.data), ['2026-11-30', '2026-11-29']);
  });
  test('sem "por", segue a data de caixa (como o Painel)', () => {
    const b = novo(); assert.deepEqual(b.call('lancamentos.list', { mes: '2026-12' }).map(r => r.descricao).sort(), ['Bolo', 'Pão']);
  });
});
