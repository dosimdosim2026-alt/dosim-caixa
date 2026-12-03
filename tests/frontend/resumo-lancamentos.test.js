'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFullApp } = require('../helpers/front');
const app = loadFullApp();
const J = c => JSON.parse(app.eval(`JSON.stringify(${c})`));
const rows = [
  { id: '1', tipo: 'entrada', valor: 100, taxa: 12.5, status: 'pago' },
  { id: '2', tipo: 'entrada', valor: 50, taxa: 0, status: 'pendente', pedido_id: 'p', quantidade: 1 },
  { id: '3', tipo: 'entrada', valor: 30, taxa: 0, status: 'pendente', pedido_id: 'p', quantidade: 1 },
  { id: '4', tipo: 'saida', valor: 40, taxa: 0, status: 'pago' }
];
const ctx = o => JSON.stringify(Object.assign({ tipo: '', situacao: '', busca: '', soEntregas: false }, o));
describe('REG-026 — resumo de Lançamentos: cada cartão diz exatamente o que soma', () => {
  test('Tudo: Resultado do período = Entradas − Saídas', () => {
    const r = J(`lancResumo(${JSON.stringify(rows)}, ${ctx({})})`);
    assert.equal(r.titulo, 'Resultado do período'); assert.equal(r.formula, 'Entradas − Saídas');
    assert.equal(r.e.rotulo, 'Entradas'); assert.equal(r.s.rotulo, 'Saídas'); assert.equal(r.valor, 152.5);
  });
  test('Em aberto: Saldo em aberto = A receber − A pagar', () => {
    const r = J(`lancResumo(${JSON.stringify(rows)}, ${ctx({ situacao: 'pendente' })})`);
    assert.equal(r.titulo, 'Saldo em aberto'); assert.equal(r.formula, 'A receber − A pagar'); assert.equal(r.e.rotulo, 'A receber'); assert.equal(r.s.rotulo, 'A pagar');
  });
  test('Concluídas: Saldo realizado = Recebido − Pago', () => {
    const r = J(`lancResumo(${JSON.stringify(rows)}, ${ctx({ situacao: 'pago' })})`);
    assert.equal(r.titulo, 'Saldo realizado'); assert.equal(r.formula, 'Recebido − Pago'); assert.equal(r.e.rotulo, 'Recebido'); assert.equal(r.s.rotulo, 'Pago');
  });
  test('quantidade conta vendas (um pedido com 2 produtos = 1), não linhas', () => {
    const r = J(`lancResumo(${JSON.stringify(rows)}, ${ctx({})})`);
    assert.equal(r.e.n, 2); assert.equal(r.s.n, 1); assert.equal(r.n, 3);
  });
  test('busca e Entregas trocam o título para o que realmente é', () => {
    assert.equal(J(`lancResumo(${JSON.stringify(rows)}, ${ctx({ busca: 'x' })})`).titulo, 'Total filtrado');
    assert.equal(J(`lancResumo(${JSON.stringify(rows)}, ${ctx({ soEntregas: true })})`).titulo, 'Total de entregas');
  });
  test('só Saídas: o valor grande é o total de saídas', () => {
    const r = J(`lancResumo(${JSON.stringify(rows)}, ${ctx({ tipo: 'saida' })})`);
    assert.equal(r.valor, 40); assert.equal(r.formula, 'Saídas');
  });
  test('Entregas do período: quantidade e valor acumulado das taxas', () => {
    const e = J(`lancEntregas(${JSON.stringify(rows.concat([{ id: '5', tipo: 'entrada', valor: 10, taxa: 7.5, status: 'pago' }]))})`);
    assert.deepEqual(e, { n: 2, valor: 20 });
    assert.deepEqual(J('lancEntregas([])'), { n: 0, valor: 0 });
  });
});

describe('REG-029 — Entregas × Abastecimento no período', () => {
  const cats = [{ id: 'c1', nome: 'Abastecimento', tipo: 'saida' }, { id: 'c2', nome: 'Insumos', tipo: 'saida' }];
  const linhas = [
    { id: '1', tipo: 'saida', valor: 200, categoria_id: 'c1' }, { id: '2', tipo: 'saida', valor: 50.5, categoria_id: 'c1', status: 'pendente' },
    { id: '3', tipo: 'saida', valor: 99, categoria_id: 'c2' }, { id: '4', tipo: 'entrada', valor: 10, categoria_id: 'c1' }
  ];
  test('soma as saídas da categoria "Abastecimento" (qualquer situação), ignorando acento e maiúsculas', () => {
    assert.deepEqual(J(`lancAbastecimento(${JSON.stringify(linhas)}, ${JSON.stringify(cats)})`), { existe: true, valor: 250.5 });
    assert.deepEqual(J(`lancAbastecimento(${JSON.stringify(linhas)}, ${JSON.stringify([{ id: 'c1', nome: 'ABASTECIMENTO', tipo: 'saida' }])})`), { existe: true, valor: 250.5 });
  });
  test('sem a categoria, não mostra a comparação', () => assert.deepEqual(J(`lancAbastecimento(${JSON.stringify(linhas)}, ${JSON.stringify([{ id: 'c2', nome: 'Insumos' }])})`), { existe: false, valor: 0 }));
});
