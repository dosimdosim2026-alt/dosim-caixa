'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const novo = () => {
  const b = loadBackend(), v = b.cat('Vendas', 'entrada');
  const base = { tipo: 'entrada', data: '2026-11-30', status: 'pago', forma: 'pix', categoria_id: v.id, contato_nome: 'Maria Souza' };
  const itens = [{ descricao: 'Bolo de cenoura', quantidade: 1, valor_unit: 80 }, { descricao: 'Brigadeiro (cento)', quantidade: 2, valor_unit: 45 }];
  const pedido = (extra, its) => b.call('lancamentos.save_pedido', Object.assign({}, base, { itens: its || itens }, extra || {}));
  return { b, v, base, itens, pedido };
};

describe('Venda com vários produtos (pedido): um lançamento por produto, ligados por pedido_id', () => {
  test('cria uma linha por produto, com quantidade, valor total do produto e o mesmo pedido_id / número', () => {
    const { b, pedido } = novo(); const r = pedido();
    const rows = b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id);
    assert.equal(rows.length, 2); assert.equal(r.pedido_num, 1);
    const bolo = rows.find(x => x.descricao === 'Bolo de cenoura'), brig = rows.find(x => x.descricao === 'Brigadeiro (cento)');
    assert.equal(bolo.valor, 80); assert.equal(brig.valor, 90); assert.equal(brig.quantidade, 2); assert.equal(brig.valor_unit, 45);
    assert.ok(rows.every(x => x.contato_nome === 'Maria Souza' && x.status === 'pago' && x.data === '2026-11-30'));
  });
  test('o número da venda é sequencial e o pedido_id é único', () => {
    const { pedido } = novo(); const a = pedido(), c = pedido();
    assert.equal(c.pedido_num, a.pedido_num + 1); assert.notEqual(a.pedido_id, c.pedido_id);
  });
  test('taxa de entrega: uma linha só, ligada ao 1º produto, dentro da venda', () => {
    const { b, pedido } = novo(); const r = pedido({ entrega_valor: 12.5 });
    const todas = b.call('lancamentos.list', {}), lista = todas.filter(x => x.pedido_id === r.pedido_id);
    assert.equal(lista.length, 2); assert.equal(lista.reduce((s, x) => s + x.taxa, 0), 12.5);
  });
  test('em aberto: todos os produtos levam o vencimento; a data da venda é a mesma', () => {
    const { b, pedido } = novo(); const r = pedido({ status: 'pendente', vencimento: '2026-12-04' });
    const rows = b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id);
    assert.ok(rows.every(x => x.status === 'pendente' && x.vencimento === '2026-12-04' && x.data_pagamento === ''));
  });
  test('validações: sem produtos, quantidade zero, saída e produto sem valor', () => {
    const { pedido } = novo();
    assert.throws(() => pedido({}, []), /ao menos um produto/i);
    assert.throws(() => pedido({}, [{ descricao: 'X', quantidade: 0, valor_unit: 5 }]), /quantidade/i);
    assert.throws(() => pedido({}, [{ descricao: 'X', quantidade: 1, valor_unit: 0 }]), /valor/i);
    assert.throws(() => pedido({ tipo: 'saida' }), /entradas/i);
  });
  test('nada é gravado se algum produto for inválido', () => {
    const { b, pedido } = novo();
    assert.throws(() => pedido({}, [{ descricao: 'A', quantidade: 1, valor_unit: 5 }, { descricao: 'B', quantidade: 1, valor_unit: 0 }]));
    assert.equal(b.call('lancamentos.list', {}).length, 0);
  });
  test('editar a venda: atualiza, remove e inclui produtos; a taxa acompanha', () => {
    const { b, pedido } = novo(); const r = pedido({ entrega_valor: 10 });
    let rows = b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id);
    const bolo = rows.find(x => x.descricao === 'Bolo de cenoura'), brig = rows.find(x => x.descricao === 'Brigadeiro (cento)');
    b.call('lancamentos.save_pedido', { tipo: 'entrada', data: '2026-11-30', status: 'pago', forma: 'pix', categoria_id: bolo.categoria_id, contato_nome: 'Maria Souza', pedido_id: r.pedido_id, entrega_valor: 10,
      itens: [{ id: brig.id, descricao: 'Brigadeiro (cento)', quantidade: 3, valor_unit: 45 }, { descricao: 'Torta', quantidade: 1, valor_unit: 60 }] });
    rows = b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id);
    assert.deepEqual(rows.map(x => x.descricao).sort(), ['Brigadeiro (cento)', 'Torta']);
    assert.equal(rows.find(x => x.descricao === 'Brigadeiro (cento)').valor, 135);
    assert.equal(rows.reduce((s, x) => s + x.taxa, 0), 10);           // a taxa não se perdeu nem duplicou
    assert.equal(rows[0].pedido_num, r.pedido_num);
  });
  test('editar e tirar a entrega remove a taxa', () => {
    const { b, pedido } = novo(); const r = pedido({ entrega_valor: 10 });
    const ids = b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id).map(x => ({ id: x.id, descricao: x.descricao, quantidade: x.quantidade, valor_unit: x.valor_unit }));
    b.call('lancamentos.save_pedido', { tipo: 'entrada', data: '2026-11-30', status: 'pago', forma: 'pix', categoria_id: novo().v.id && b.call('lancamentos.list', {})[0].categoria_id, pedido_id: r.pedido_id, entrega_valor: '', itens: ids });
    assert.equal(b.call('lancamentos.list', {}).reduce((s, x) => s + x.taxa, 0), 0);
  });
  test('dar baixa em um produto quita a venda inteira (produtos e taxa)', () => {
    const { b, pedido } = novo(); const r = pedido({ status: 'pendente', vencimento: '2026-12-04', entrega_valor: 5 });
    const um = b.call('lancamentos.list', {}).find(x => x.pedido_id === r.pedido_id);
    b.call('lancamentos.baixa', { id: um.id, hoje: '2026-12-01' });
    const tudo = b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id);
    assert.ok(tudo.every(x => x.status === 'pago' && x.data_pagamento === '2026-12-01'));
  });
  test('excluir a venda leva os produtos e a taxa', () => {
    const { b, pedido } = novo(); const r = pedido({ entrega_valor: 5 }), outra = pedido();
    const res = b.call('lancamentos.remove_pedido', { pedido_id: r.pedido_id });
    assert.equal(res.removidas, 3);
    assert.deepEqual([...new Set(b.call('lancamentos.list', {}).map(x => x.pedido_id))], [outra.pedido_id]);
  });
});

describe('Ranking dos produtos mais vendidos (dashboard.summary)', () => {
  const resumo = (b, ref = '2026-11') => b.call('dashboard.summary', { periodo: 'mes', ref, hoje: '2026-11-30' }).ranking;
  test('soma unidades e valor por produto, ignora a taxa de entrega e saídas; venda antiga conta 1 unidade', () => {
    const { b, v, pedido } = novo();
    pedido({ entrega_valor: 12.5 });
    pedido({}, [{ descricao: 'Brigadeiro (cento)', quantidade: 1, valor_unit: 45 }]);
    b.call('lancamentos.save', { tipo: 'entrada', valor: 30, descricao: 'brigadeiro (cento)', data: '2026-11-10', categoria_id: v.id, status: 'pago', forma: 'pix' });
    b.call('lancamentos.save', { tipo: 'saida', valor: 99, descricao: 'Brigadeiro (cento)', data: '2026-11-10', categoria_id: b.cat('Insumos', 'saida').id, status: 'pago', forma: 'pix' });
    const r = resumo(b);
    assert.deepEqual(r.map(x => x.nome), ['Brigadeiro (cento)', 'Bolo de cenoura']);
    assert.equal(r[0].unidades, 4); assert.equal(r[0].valor, 165); assert.equal(r[0].vendas, 3);
    assert.equal(r[1].unidades, 1);
  });
  test('o período segue a data da venda e respeita o mês/ano pedido', () => {
    const { b, pedido } = novo(); pedido();
    assert.equal(resumo(b, '2026-12').length, 0);
    assert.equal(b.call('dashboard.summary', { periodo: 'ano', ref: '2026', hoje: '2026-11-30' }).ranking.length, 2);
  });
});
