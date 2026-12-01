'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

describe('Painel: vendido × recebido (pela data da venda)', () => {
  const novo = () => {
    const b = loadBackend(), v = b.cat('Vendas', 'entrada'), s = b.cat('Insumos', 'saida');
    const add = x => b.call('lancamentos.save', Object.assign({ tipo: 'entrada', categoria_id: v.id, forma: 'pix', data: '2026-11-10' }, x));
    add({ valor: 100, status: 'pago', data_pagamento: '2026-11-10', descricao: 'A' });
    add({ valor: 60, status: 'pendente', vencimento: '2026-12-05', descricao: 'B' });
    add({ valor: 40, status: 'pago', data_pagamento: '2026-12-02', descricao: 'C' });            // vendido em nov, recebido em dez
    add({ valor: 500, status: 'pago', data_pagamento: '2026-10-01', data: '2026-10-01', descricao: 'D' });   // outro mês
    b.call('lancamentos.save', { tipo: 'saida', valor: 70, categoria_id: s.id, forma: 'pix', data: '2026-11-11', status: 'pago', descricao: 'Farinha' });
    return b;
  };
  const vendas = (b, periodo, ref) => b.call('dashboard.summary', { periodo, ref, hoje: '2026-12-01' }).vendas;
  test('vendido = tudo que foi vendido no período; recebido = o que já foi pago; a receber = o resto; % recebido', () => {
    const r = vendas(novo(), 'mes', '2026-11');
    assert.deepEqual([r.vendido, r.recebido, r.aReceber, r.pct], [200, 140, 60, 70]);
  });
  test('ignora saídas e outros períodos; ano soma os meses', () => {
    const b = novo(); assert.equal(vendas(b, 'mes', '2026-12').vendido, 0); assert.equal(vendas(b, 'mes', '2026-12').pct, 0);
    assert.equal(vendas(b, 'ano', '2026').vendido, 700);
  });
  test('inclui a taxa de entrega no vendido', () => {
    const b = novo(), v = b.cat('Vendas', 'entrada');
    b.call('lancamentos.save', { tipo: 'entrada', valor: 10, categoria_id: v.id, forma: 'pix', data: '2026-11-12', status: 'pendente', vencimento: '2026-12-10', descricao: 'E', entrega_valor: 5 });
    const r = vendas(b, 'mes', '2026-11'); assert.equal(r.vendido, 215); assert.equal(r.aReceber, 75);
  });
});
