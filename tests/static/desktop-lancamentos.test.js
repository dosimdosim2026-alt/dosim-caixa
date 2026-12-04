'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), lanc = lê('js_lancamentos.html');
const desk = css.slice(css.indexOf('/*desktop-lancamentos*/'), css.indexOf('@media(max-width:899px){/*layout-celular*/'));
describe('REG-027 — Lançamentos no desktop é tabela (não o celular esticado)', () => {
  test('bloco de CSS desktop existe e só vale a partir de 900px', () => { assert.ok(desk.length > 100); assert.match(desk, /@media\(min-width:900px\)/); });
  test('linhas viram colunas: descrição (com cliente embaixo), categoria, forma, situação, valor + cabeçalho', () => {
    assert.match(desk, /\.thead,\.list\.lanc \.item\{[^}]*display:grid/); assert.match(desk, /\.thead\{/);
    for (const c of ['cat', 'forma', 'sit']) assert.match(lanc, new RegExp('cell ' + c));
    assert.match(lanc, /class="thead"/);
  });
  test('no celular as colunas extras ficam escondidas', () => assert.match(css, /\.cell\{display:none\}/));
  test('faixa de 4 cartões de resumo no desktop, com Entregas (qtd e R$)', () => {
    assert.match(lanc, /class="resumo"/); assert.match(lanc, /Taxas de entrega/); assert.match(desk, /\.resumo\{display:grid;grid-template-columns/);
  });
  test('cartão de entregas usa lancEntregas sobre o período inteiro', () => assert.match(lanc, /lancEntregas\(todosMes \|\| doMes\)/));
});
