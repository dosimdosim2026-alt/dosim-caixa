'use strict';
/** Desempenho: cada chamada à planilha custa ~100–400 ms no Apps Script. Estes testes travam o número de acessos por rota. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

function montar() {
  const b = loadBackend(), n = {};
  const bump = k => { n[k] = (n[k] || 0) + 1; };
  const wrap = (o, k, tag) => { const f = o[k]; o[k] = function (...a) { bump(tag); return f.apply(this, a); }; };
  const v = b.cat('Vendas', 'entrada'); b.cat('Insumos', 'saida'); b.call('lancamentos.list', {});
  const sh = b.ss.getSheetByName('lancamentos');
  wrap(b.ss, 'getSheetByName', 'abas'); wrap(b.ctx.SpreadsheetApp, 'getActiveSpreadsheet', 'planilha'); wrap(b.ctx.SpreadsheetApp, 'openById', 'planilha');
  const RP = Object.getPrototypeOf(sh.getRange(1, 1)), SP = Object.getPrototypeOf(sh);
  wrap(RP, 'getValues', 'leituras'); wrap(SP, 'getLastRow', 'ultimaLinha');
  const gp = b.ctx.PropertiesService.getScriptProperties; b.ctx.PropertiesService.getScriptProperties = () => { bump('propriedades'); return gp(); };
  const base = { tipo: 'entrada', data: '2026-11-30', status: 'pago', forma: 'pix', categoria_id: v.id, contato_nome: 'Maria' };
  const conta = fn => { Object.keys(n).forEach(k => delete n[k]); const r = fn(); return { r, n: Object.assign({}, n) }; };
  return { b, base, conta };
}

describe('Desempenho do servidor — acessos à planilha por requisição', () => {
  test('a planilha é aberta no máximo 1 vez por requisição (salvar simples)', () => {
    const { b, base, conta } = montar();
    const x = conta(() => b.call('lancamentos.save', Object.assign({}, base, { valor: 10, descricao: 'Bolo' })));
    assert.ok((x.n.planilha || 0) <= 1, JSON.stringify(x.n)); assert.ok((x.n.propriedades || 0) <= 2, JSON.stringify(x.n));
  });
  test('venda com 3 produtos e entrega: poucas leituras e a planilha aberta uma vez só', () => {
    const { b, base, conta } = montar();
    const x = conta(() => b.call('lancamentos.save_pedido', Object.assign({}, base, { entrega_valor: 5, itens: [1, 2, 3].map(i => ({ descricao: 'P' + i, quantidade: 1, valor_unit: 10 })) })));
    assert.ok((x.n.planilha || 0) <= 1, JSON.stringify(x.n)); assert.ok((x.n.leituras || 0) <= 6, JSON.stringify(x.n)); assert.ok((x.n.abas || 0) <= 4, JSON.stringify(x.n));
  });
  test('painel e bootstrap leem cada aba uma vez', () => {
    const { b, conta } = montar();
    assert.ok((conta(() => b.call('dashboard.summary', { periodo: 'mes', ref: '2026-11', hoje: '2026-11-30' })).n.leituras || 0) <= 2);
    assert.ok((conta(() => b.call('core.bootstrap')).n.leituras || 0) <= 4);
  });
});

describe('Cache por requisição não vaza entre chamadas nem esconde gravações', () => {
  test('edição direta na planilha entre duas chamadas aparece na segunda', () => {
    const { b, base } = montar(); const s = b.call('lancamentos.save', Object.assign({}, base, { valor: 10, descricao: 'Bolo' }));
    const sh = b.sheet('lancamentos'); const col = 6;                                        // coluna "valor"
    sh.getRange(2, col).setValues([[77]]);
    assert.equal(b.call('lancamentos.list', {}).find(r => r.id === s.id).valor, 77);
  });
  test('dentro da mesma requisição, depois de gravar, a leitura enxerga o que foi gravado', () => {
    const { b, base } = montar();
    const r = b.call('lancamentos.save_pedido', Object.assign({}, base, { itens: [{ descricao: 'A', quantidade: 1, valor_unit: 5 }, { descricao: 'B', quantidade: 1, valor_unit: 6 }] }));
    assert.equal(b.call('lancamentos.list', {}).filter(x => x.pedido_id === r.pedido_id).length, 2);
    assert.equal(b.call('lancamentos.save_pedido', Object.assign({}, base, { pedido_id: r.pedido_id, itens: [{ descricao: 'A', quantidade: 2, valor_unit: 5, id: b.call('lancamentos.list', {}).find(x => x.descricao === 'A').id }] })).pedido_num, 1);
  });
});
