'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const base = b => ({ tipo: 'entrada', valor: 100, data: '2026-11-20', descricao: 'Bolo de cenoura', categoria_id: b.cat('Vendas', 'entrada').id, forma: 'pix' });
const lista = b => b.call('lancamentos.list', { mes: '2026-11' });          // o que a tela vê: taxa dentro do card da venda
const brutas = b => b.run("Db.list('lancamentos')");                          // linhas reais da planilha
const taxaDe = (b, id) => brutas(b).find(r => r.venda_id === id);

describe('Taxa de entrega — linha própria, vinculada à venda', () => {
  test('cria a venda e a taxa (categoria "Taxa de entrega") ligada pelo venda_id', () => {
    const b = loadBackend(), venda = b.call('lancamentos.save', { ...base(b), entrega_valor: 12.5, contato_nome: 'Maria' });
    assert.equal(venda.valor, 100); assert.equal(brutas(b).length, 2);
    const taxa = taxaDe(b, venda.id), cat = b.call('categorias.list').find(c => c.nome === 'Taxa de entrega');
    assert.ok(taxa); assert.equal(taxa.categoria_id, cat.id); assert.equal(cat.tipo, 'entrada'); assert.equal(taxa.valor, 12.5);
    assert.equal(taxa.descricao, 'Taxa de entrega · Bolo de cenoura'); assert.equal(taxa.contato_nome, 'Maria');
    assert.equal(taxa.data, '2026-11-20'); assert.equal(taxa.forma, 'pix'); assert.equal(taxa.status, 'pago');
  });

  test('a lista mostra só a venda, com a taxa dentro do mesmo card (taxa, taxa_id)', () => {
    const b = loadBackend(), venda = b.call('lancamentos.save', { ...base(b), entrega_valor: 12.5 });
    const rows = lista(b); assert.equal(rows.length, 1);
    assert.equal(rows[0].id, venda.id); assert.equal(rows[0].valor, 100); assert.equal(rows[0].taxa, 12.5); assert.equal(rows[0].taxa_id, taxaDe(b, venda.id).id);
  });

  test('venda sem taxa: taxa = 0; taxa órfã (venda fora da lista) aparece sozinha', () => {
    const b = loadBackend(); b.call('lancamentos.save', base(b));
    assert.equal(lista(b)[0].taxa, 0);
    const v = b.call('lancamentos.save', { ...base(b), data: '2026-10-05', entrega_valor: 8 });
    assert.equal(b.call('lancamentos.list', { mes: '2026-10' }).length, 1);
    b.run(`Db.update('lancamentos', '${v.id}', { data: '2026-09-01', data_pagamento: '2026-09-01' })`);          // desalinha: venda em setembro, taxa em outubro
    const out = b.call('lancamentos.list', { mes: '2026-10' }); assert.equal(out.length, 1); assert.equal(out[0].valor, 8);
  });

  test('reaproveita a categoria (não duplica) e respeita pendente / data de pagamento', () => {
    const b = loadBackend();
    b.call('lancamentos.save', { ...base(b), entrega_valor: 5 });
    const p = b.call('lancamentos.save', { ...base(b), status: 'pendente', vencimento: '2026-11-25', entrega_valor: 10 });
    assert.equal(b.call('categorias.list').filter(c => c.nome === 'Taxa de entrega').length, 1);
    const t = taxaDe(b, p.id); assert.equal(t.status, 'pendente'); assert.equal(t.vencimento, '2026-11-25'); assert.equal(t.data_pagamento || '', '');
    const q = b.call('lancamentos.save', { ...base(b), data_pagamento: '2026-11-22', entrega_valor: 10 });
    assert.equal(taxaDe(b, q.id).data_pagamento, '2026-11-22');
  });

  test('sem taxa (vazio ou zero): nada além da venda', () => {
    const b = loadBackend();
    b.call('lancamentos.save', base(b)); b.call('lancamentos.save', { ...base(b), entrega_valor: 0 }); b.call('lancamentos.save', { ...base(b), entrega_valor: '' });
    assert.equal(brutas(b).length, 3); assert.ok(!b.call('categorias.list').some(c => c.nome === 'Taxa de entrega'));
  });

  test('recusa: valor inválido, saída, venda parcelada — e não grava nada', () => {
    const b = loadBackend(), p = base(b);
    assert.throws(() => b.call('lancamentos.save', { ...p, entrega_valor: -3 }), /taxa de entrega/i);
    assert.throws(() => b.call('lancamentos.save', { ...p, entrega_valor: 'abc' }), /taxa de entrega/i);
    assert.throws(() => b.call('lancamentos.save', { ...p, tipo: 'saida', categoria_id: b.cat('Fornecedores', 'saida').id, entrega_valor: 5 }), /só.*entrada/i);
    assert.throws(() => b.call('lancamentos.save', { ...p, parcelado: true, parcelas: 3, vencimento: '2026-12-01', entrega_valor: 5 }), /parcel/i);
    assert.throws(() => b.call('lancamentos.save', { ...p, valor: 0, entrega_valor: 5 }), /valor maior que zero/);
    assert.equal(brutas(b).length, 0);
  });

  test('a taxa soma nas entradas do período', () => {
    const b = loadBackend(); b.call('lancamentos.save', { ...base(b), entrega_valor: 15 });
    assert.equal(b.call('dashboard.summary', { periodo: 'mes', ref: '2026-11', hoje: '2026-11-28' }).entradas, 115);
  });
});

describe('Taxa de entrega — acompanha a venda', () => {
  test('editar a venda: valor da taxa muda, é criada (se não havia) ou removida (vazio/0)', () => {
    const b = loadBackend(), v = b.call('lancamentos.save', base(b));
    b.call('lancamentos.save', { ...v, entrega_valor: 9 }); assert.equal(taxaDe(b, v.id).valor, 9);
    b.call('lancamentos.save', { ...v, entrega_valor: 14 }); assert.equal(brutas(b).length, 2); assert.equal(taxaDe(b, v.id).valor, 14);
    b.call('lancamentos.save', { ...v, valor: 120 }); assert.equal(taxaDe(b, v.id).valor, 14);                 // sem o campo: não mexe
    b.call('lancamentos.save', { ...v, entrega_valor: '' }); assert.equal(taxaDe(b, v.id), undefined); assert.equal(brutas(b).length, 1);
  });

  test('editar a venda sincroniza a taxa: situação, datas, forma, cliente e descrição', () => {
    const b = loadBackend(), v = b.call('lancamentos.save', { ...base(b), status: 'pendente', vencimento: '2026-11-25', entrega_valor: 10 });
    b.call('lancamentos.save', { ...v, status: 'pago', data_pagamento: '2026-11-26', forma: 'dinheiro', contato_nome: 'Ana', descricao: 'Bolo de cenoura G', entrega_valor: 10 });
    const t = taxaDe(b, v.id);
    assert.equal(t.status, 'pago'); assert.equal(t.data_pagamento, '2026-11-26'); assert.equal(t.forma, 'dinheiro'); assert.equal(t.contato_nome, 'Ana'); assert.equal(t.descricao, 'Taxa de entrega · Bolo de cenoura G');
  });

  test('dar baixa na venda dá baixa na taxa junto', () => {
    const b = loadBackend(), v = b.call('lancamentos.save', { ...base(b), status: 'pendente', vencimento: '2026-11-25', entrega_valor: 10 });
    b.call('lancamentos.baixa', { id: v.id, data_pagamento: '2026-11-27', forma: 'pix', hoje: '2026-11-28' });
    const t = taxaDe(b, v.id); assert.equal(t.status, 'pago'); assert.equal(t.data_pagamento, '2026-11-27');
  });

  test('excluir a venda exclui a taxa; excluir só a taxa mantém a venda', () => {
    const b = loadBackend(), v = b.call('lancamentos.save', { ...base(b), entrega_valor: 10 }), w = b.call('lancamentos.save', { ...base(b), entrega_valor: 7 });
    b.call('lancamentos.remove', { id: v.id }); assert.equal(brutas(b).length, 2); assert.equal(taxaDe(b, v.id), undefined);
    b.call('lancamentos.remove', { id: taxaDe(b, w.id).id }); assert.equal(brutas(b).length, 1); assert.equal(lista(b)[0].id, w.id);
  });

  test('editar uma parcela ou uma saída com taxa é recusado', () => {
    const b = loadBackend(), p = base(b);
    const par = b.call('lancamentos.save', { ...p, parcelado: true, parcelas: 2, vencimento: '2026-12-01' });
    const um = brutas(b).find(r => r.grupo_id);
    assert.throws(() => b.call('lancamentos.save', { ...um, entrega_valor: 5 }), /parcel/i); assert.ok(par);
    const s = b.call('lancamentos.save', { ...p, tipo: 'saida', categoria_id: b.cat('Fornecedores', 'saida').id });
    assert.throws(() => b.call('lancamentos.save', { ...s, entrega_valor: 5 }), /só.*entrada/i);
  });
});

describe('Taxa de entrega — Painel (contas a receber)', () => {
  test('o radar conta a venda uma vez, com a taxa dentro; o total inclui a taxa', () => {
    const b = loadBackend(), v = b.call('lancamentos.save', { ...base(b), status: 'pendente', vencimento: '2026-11-30', entrega_valor: 10 });
    const r = b.call('dashboard.summary', { periodo: 'mes', ref: '2026-11', hoje: '2026-11-28' }).contasReceber;
    assert.equal(r.qtd, 1); assert.equal(r.total, 110); assert.equal(r.itens.length, 1);
    assert.equal(r.itens[0].id, v.id); assert.equal(r.itens[0].taxa, 10); assert.equal(r.proximos7.qtd, 1);
  });
});
