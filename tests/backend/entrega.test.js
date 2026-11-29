'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const base = b => ({ tipo: 'entrada', valor: 100, data: '2026-11-20', descricao: 'Bolo de cenoura', categoria_id: b.cat('Vendas', 'entrada').id, forma: 'pix' });
const todas = b => b.call('lancamentos.list', { mes: '2026-11' });

describe('Taxa de entrega — vira uma linha separada (entrada)', () => {
  test('cria a venda e, ao lado, a taxa como outro lançamento na categoria "Taxa de entrega"', () => {
    const b = loadBackend(), venda = b.call('lancamentos.save', { ...base(b), entrega_valor: 12.5, contato_nome: 'Maria' });
    assert.equal(venda.valor, 100); assert.equal(venda.descricao, 'Bolo de cenoura');
    const rows = todas(b); assert.equal(rows.length, 2);
    const taxa = rows.find(r => r.id !== venda.id), cat = b.call('categorias.list').find(c => c.nome === 'Taxa de entrega');
    assert.ok(cat); assert.equal(cat.tipo, 'entrada');
    assert.equal(taxa.categoria_id, cat.id); assert.equal(taxa.tipo, 'entrada'); assert.equal(taxa.valor, 12.5);
    assert.equal(taxa.descricao, 'Taxa de entrega · Bolo de cenoura'); assert.equal(taxa.contato_nome, 'Maria');
    assert.equal(taxa.data, '2026-11-20'); assert.equal(taxa.forma, 'pix'); assert.equal(taxa.status, 'pago');
  });

  test('reaproveita a categoria nas próximas vezes (não duplica)', () => {
    const b = loadBackend();
    b.call('lancamentos.save', { ...base(b), entrega_valor: 5 }); b.call('lancamentos.save', { ...base(b), entrega_valor: 7 });
    assert.equal(b.call('categorias.list').filter(c => c.nome === 'Taxa de entrega').length, 1);
  });

  test('venda pendente: a taxa nasce pendente, com o mesmo vencimento e sem data de pagamento', () => {
    const b = loadBackend();
    b.call('lancamentos.save', { ...base(b), status: 'pendente', vencimento: '2026-11-25', entrega_valor: 10 });
    const taxa = todas(b).find(r => r.descricao.startsWith('Taxa de entrega'));
    assert.equal(taxa.status, 'pendente'); assert.equal(taxa.vencimento, '2026-11-25'); assert.equal(taxa.data_pagamento || '', '');
  });

  test('venda paga em outra data: a taxa herda a data do pagamento', () => {
    const b = loadBackend();
    b.call('lancamentos.save', { ...base(b), data_pagamento: '2026-11-22', entrega_valor: 10 });
    assert.equal(todas(b).find(r => r.descricao.startsWith('Taxa de entrega')).data_pagamento, '2026-11-22');
  });

  test('sem taxa (vazio ou zero): nada além da venda', () => {
    const b = loadBackend();
    b.call('lancamentos.save', base(b)); b.call('lancamentos.save', { ...base(b), entrega_valor: 0 }); b.call('lancamentos.save', { ...base(b), entrega_valor: '' });
    assert.equal(todas(b).length, 3); assert.ok(!b.call('categorias.list').some(c => c.nome === 'Taxa de entrega'));
  });

  test('valor inválido, saída, edição e parcelamento são recusados — e nada é gravado', () => {
    const b = loadBackend(), p = base(b);
    assert.throws(() => b.call('lancamentos.save', { ...p, entrega_valor: -3 }), /taxa de entrega/i);
    assert.throws(() => b.call('lancamentos.save', { ...p, entrega_valor: 'abc' }), /taxa de entrega/i);
    const sai = b.cat('Fornecedores', 'saida');
    assert.throws(() => b.call('lancamentos.save', { ...p, tipo: 'saida', categoria_id: sai.id, entrega_valor: 5 }), /só.*entrada/i);
    const l = b.call('lancamentos.save', p);
    assert.throws(() => b.call('lancamentos.save', { ...l, entrega_valor: 5 }), /novo lançamento/i);
    assert.throws(() => b.call('lancamentos.save', { ...p, parcelado: true, parcelas: 3, vencimento: '2026-12-01', entrega_valor: 5 }), /parcel/i);
    assert.equal(todas(b).length, 1);
  });

  test('venda inválida não deixa a taxa solta', () => {
    const b = loadBackend();
    assert.throws(() => b.call('lancamentos.save', { ...base(b), valor: 0, entrega_valor: 5 }), /valor maior que zero/);
    assert.equal(todas(b).length, 0);
  });

  test('a taxa soma nas entradas do período, separada da categoria Vendas', () => {
    const b = loadBackend();
    b.call('lancamentos.save', { ...base(b), entrega_valor: 15 });
    const d = b.call('dashboard.summary', { periodo: 'mes', ref: '2026-11', hoje: '2026-11-28' });
    assert.equal(d.entradas, 115);
  });
});
