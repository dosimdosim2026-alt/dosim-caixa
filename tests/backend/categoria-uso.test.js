'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

describe('Categoria em uso: mostra exatamente onde está sendo usada', () => {
  const montar = () => {
    const b = loadBackend(), v = b.cat('Vendas', 'entrada');
    const venda = b.call('lancamentos.save', { tipo: 'entrada', valor: 50, descricao: 'Bolo', data: '2026-11-20', status: 'pago', forma: 'pix', categoria_id: v.id, contato_nome: 'Maria', entrega_valor: 8 });
    const taxaCat = b.call('categorias.list').find(c => c.nome === 'Taxa de entrega');
    return { b, v, venda, taxaCat };
  };
  test('taxa ligada a uma venda (invisível na lista) segura a categoria e o uso diz isso', () => {
    const { b, taxaCat, venda } = montar();
    const u = b.call('categorias.uso', { id: taxaCat.id });
    assert.equal(u.lancamentos, 1); assert.equal(u.taxasVinculadas, 1); assert.equal(u.exemplos[0].taxa, true);
    assert.equal(u.exemplos[0].descricao, 'Bolo'); assert.equal(u.exemplos[0].data, '2026-11-20'); assert.equal(u.exemplos[0].cliente, 'Maria'); assert.ok(venda.id);
  });
  test('o erro de exclusão traz contagem e explica as taxas ligadas a vendas', () => {
    const { b, taxaCat } = montar();
    assert.throws(() => b.call('categorias.remove', { id: taxaCat.id }), /em uso por 1 lançamento.*1.*taxa de entrega.*venda/is);
  });
  test('itens do catálogo também são listados pelo nome', () => {
    const { b, v } = montar(); b.call('catalogo.save', { tipo: 'entrada', nome: 'Torta', preco: 30, categoria_id: v.id, ativo: true });
    assert.deepEqual(b.call('categorias.uso', { id: v.id }).itens.map(i => i.nome), ['Torta']);
  });
  test('categoria sem uso: uso zerado e a exclusão passa', () => {
    const { b } = montar(); const c = b.cat('Teste', 'saida');
    const u = b.call('categorias.uso', { id: c.id }); assert.equal(u.lancamentos, 0); assert.equal(u.itens.length, 0);
    assert.equal(b.call('categorias.remove', { id: c.id }), true);
  });
  test('depois de remover a taxa da venda (entrega vazia), a categoria pode ser excluída', () => {
    const { b, taxaCat, venda } = montar();
    b.call('lancamentos.save', { id: venda.id, tipo: 'entrada', valor: 50, descricao: 'Bolo', data: '2026-11-20', status: 'pago', forma: 'pix', categoria_id: venda.categoria_id, contato_nome: 'Maria', entrega_valor: '' });
    assert.equal(b.call('categorias.uso', { id: taxaCat.id }).lancamentos, 0); assert.equal(b.call('categorias.remove', { id: taxaCat.id }), true);
  });
  test('lista de exemplos é limitada e vem da mais recente para a mais antiga', () => {
    const { b, v } = montar();
    for (let i = 1; i <= 20; i++) b.call('lancamentos.save', { tipo: 'entrada', valor: i, descricao: 'x' + i, data: '2026-10-' + String(i).padStart(2, '0'), status: 'pago', forma: 'pix', categoria_id: v.id });
    const u = b.call('categorias.uso', { id: v.id }); assert.equal(u.lancamentos, 21); assert.equal(u.exemplos.length, 15); assert.equal(u.exemplos[0].data, '2026-11-20');
  });
});
