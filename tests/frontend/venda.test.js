'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFullApp } = require('../helpers/front');

const app = loadFullApp();
const J = c => JSON.parse(app.eval(`JSON.stringify(${c})`));
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');

describe('Venda com vários produtos — cálculos', () => {
  test('total = soma de (quantidade × valor) + entrega, em centavos, com unidades', () => {
    const t = J(`vendaTotais([{ quantidade: 1, valor_unit: 80 }, { quantidade: 2, valor_unit: 45.1 }, { quantidade: 0.5, valor_unit: 33.33 }], 12.5)`);
    assert.equal(t.produtos, 186.87); assert.equal(t.entrega, 12.5); assert.equal(t.total, 199.37); assert.equal(t.unidades, 3.5);
  });
  test('linhas em branco ou inválidas valem zero (não geram NaN)', () => {
    const t = J(`vendaTotais([{ quantidade: '', valor_unit: '' }, { quantidade: 'x', valor_unit: 5 }], undefined)`);
    assert.deepEqual([t.produtos, t.entrega, t.total, t.unidades], [0, 0, 0, 0]);
  });
});

describe('Venda com vários produtos — lista', () => {
  const lin = [
    { id: 'a', pedido_id: 'P1', pedido_num: 42, descricao: 'Bolo', quantidade: 1, valor: 80, taxa: 12.5, tipo: 'entrada', data: '2026-11-30' },
    { id: 'b', pedido_id: 'P1', pedido_num: 42, descricao: 'Brigadeiro', quantidade: 2, valor: 90, taxa: 0, tipo: 'entrada', data: '2026-11-30' },
    { id: 'c', descricao: 'Salgado', valor: 45, taxa: 0, tipo: 'entrada', data: '2026-11-29' },
  ];
  test('produtos da mesma venda viram um cartão só (soma e taxa), antigos ficam como estão', () => {
    const r = J(`lancPedidos(${JSON.stringify(lin)})`);
    assert.equal(r.length, 2); assert.equal(r[0]._pedido, true); assert.equal(r[0].itens.length, 2);
    assert.equal(r[0].valor, 170); assert.equal(r[0].taxa, 12.5); assert.equal(r[1].id, 'c'); assert.ok(!r[1]._pedido);
  });
  test('não altera as linhas originais (o filtro por produto continua enxergando cada item)', () => {
    assert.equal(J(`(() => { const x = ${JSON.stringify(lin)}; lancPedidos(x); return x[0].valor; })()`), 80);
  });
  test('busca acha pelo número da venda', () => {
    const r = J(`lancFiltra(${JSON.stringify(lin)}, '#42', false).map(x => x.id)`);
    assert.deepEqual(r, ['a', 'b']);
  });
  test('formata quantidade (inteira, decimal com vírgula)', () => {
    assert.equal(app.eval('qtdFmt(2)'), '2'); assert.equal(app.eval('qtdFmt(0.5)'), '0,5'); assert.equal(app.eval('qtdFmt("")'), '1');
  });
});

describe('Venda com vários produtos — telas', () => {
  const src = lê('js_lancamentos.html'), dash = lê('js_dashboard.html'), core = lê('js_core.html');
  test('formulário envia para lancamentos.save_pedido e exclui por remove_pedido', () => {
    assert.match(src, /API\.call\('lancamentos\.save_pedido'/); assert.match(src, /API\.call\('lancamentos\.remove_pedido'/);
  });
  test('situação sem padrão também na venda', () => assert.match(src, /Selecione se está/));
  test('Entrada nova abre o formulário de venda; abrir pela lista/painel respeita o pedido', () => {
    assert.match(src, /Lanc\.abrir\s*=|abrir\(/); assert.match(dash, /Lanc\.abrir\(/);
  });
  test('Painel mostra o ranking dos produtos mais vendidos', () => { assert.match(dash, /Produtos mais vendidos/); assert.match(dash, /d\.ranking/); });
  test('o lançamento simples continua acessível (parcelado/saída) sem voltar para a venda', () => assert.match(src, /_simples/));
});

describe('Busca de produto enquanto digita', () => {
  const cat = [{ nome: 'Bolo de cenoura' }, { nome: 'Brigadeiro (cento)' }, { nome: 'Pão de mel' }, { nome: 'Cenoura crua' }];
  const f = t => J(`filtraProdutos(${JSON.stringify(cat)}, ${JSON.stringify(t)}).map(c => c.nome)`);
  test('sem texto lista todos em ordem alfabética', () => assert.deepEqual(f(''), ['Bolo de cenoura', 'Brigadeiro (cento)', 'Cenoura crua', 'Pão de mel']));
  test('filtra por trecho, sem acento e sem diferenciar maiúscula; quem começa com o texto vem primeiro', () => {
    assert.deepEqual(f('CENOURA'), ['Cenoura crua', 'Bolo de cenoura']); assert.deepEqual(f('pao'), ['Pão de mel']); assert.deepEqual(f('xyz'), []);
  });
});
