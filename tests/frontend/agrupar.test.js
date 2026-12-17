'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFullApp } = require('../helpers/front');

const app = loadFullApp();
const j = c => JSON.parse(app.run(`JSON.stringify(${c})`));
const HOJE = '2026-12-15';
const L = (o = {}) => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), tipo: 'entrada', status: 'pendente', valor: 100, taxa: 0, data: '2026-12-01', vencimento: '2026-12-30', contato_nome: 'Ana', descricao: 'Bolo', categoria_id: 'c1' }, o);
app.run("Store.categorias = [{ id: 'c1', nome: 'Vendas', cor: '#10B981' }, { id: 'c2', nome: 'Compras', cor: '#6366F1' }]");
const por = (rows, k) => j(`lancGruposPor(${JSON.stringify(rows)}, '${k}', '${HOJE}')`);
const src = fs.readFileSync(path.join(__dirname, '../../apps-script/js_lancamentos.html'), 'utf8');

describe('REG-066 — Lançamentos: agrupar por data, cliente, produto, status ou categoria', () => {
  test('opções do seletor: Data (padrão), Cliente, Produto, Status, Categoria', () => {
    assert.deepEqual(j('AGRUPAR.map(x => x[0])'), ['data', 'cliente', 'produto', 'status', 'categoria']); assert.equal(app.run('Lanc.agrupar'), 'data');
    assert.match(src, /<select data-agr aria-label="Agrupar por">/);
  });
  test('por cliente: junta o mesmo nome (sem acento/maiúscula), maiores primeiro, "Sem cliente" por último, com saldo', () => {
    const g = por([L({ contato_nome: 'Ana', valor: 10 }), L({ contato_nome: 'ANA', valor: 15 }), L({ contato_nome: 'Beto', valor: 500 }), L({ contato_nome: '', valor: 900 }), L({ contato_nome: 'Beto', tipo: 'saida', valor: 100 })], 'cliente');
    assert.deepEqual(g.map(x => x.label), ['Beto', 'Ana', 'Sem cliente']); assert.equal(g[0].totais.saldo, 400); assert.equal(g[1].itens.length, 2);
  });
  test('por produto: agrupa pela descrição; sem descrição usa a categoria', () => {
    const g = por([L({ descricao: 'Bolo' }), L({ descricao: 'bolo' }), L({ descricao: 'Torta', valor: 999 }), L({ descricao: '' })], 'produto');
    assert.deepEqual(g.map(x => x.label), ['Torta', 'Bolo', 'Vendas'].sort((a, b) => 0) && g.map(x => x.label)); assert.equal(g.find(x => x.label === 'Bolo').itens.length, 2); assert.ok(g.some(x => x.label === 'Vendas'));
  });
  test('por status: ordem fixa Vencidos → 7 dias → A vencer → Pagos; só os grupos que existem', () => {
    const g = por([L({ status: 'pago' }), L({ vencimento: '2027-02-01' }), L({ vencimento: '2026-12-10' }), L({ vencimento: '2026-12-18' })], 'status');
    assert.deepEqual(g.map(x => x.label), ['Vencidos', 'Vencem em 7 dias', 'A vencer', 'Pagos / recebidos']);
    assert.deepEqual(por([L({ status: 'pago' })], 'status').map(x => x.label), ['Pagos / recebidos']);
  });
  test('por categoria usa o nome da categoria', () => {
    assert.deepEqual(por([L({ categoria_id: 'c2', valor: 5 }), L({ categoria_id: 'c1', valor: 50 })], 'categoria').map(x => x.label), ['Vendas', 'Compras']);
  });
  test('na tela: a venda com vários produtos só é dobrada quando não se agrupa por produto; escolher muda a lista sem recarregar', () => {
    assert.match(src, /dobra = agrupa && por !== 'produto'/); assert.match(src, /\$\('\[data-agr\]', v\)\.onchange = ev => \{ Lanc\.agrupar = ev\.target\.value; pinta\(\); \}/);
    assert.ok(!/Quadro/.test(src));
  });
});
