'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), venda = lê('js_lancamentos.html'), dash = lê('js_dashboard.html');

describe('Venda: busca de produto com filtro enquanto digita', () => {
  test('campo de busca por linha, com sugestões filtradas por texto normalizado e escolha por toque', () => {
    assert.match(venda, /data-k="busca"/); assert.match(venda, /class="sugest"/); assert.match(venda, /function filtraProdutos|const filtraProdutos/); assert.match(venda, /data-pick/);
  });
  test('não depende mais da lista rolável (select) para escolher o produto', () => assert.ok(!/Selecione o produto…/.test(venda)));
  test('estilo das sugestões: rolagem própria e limite de altura', () => assert.match(css, /\.sugest\{[^}]*max-height[^}]*overflow-y:auto/));
});
describe('Pendências por contato: nome comprido não empurra o valor para fora', () => {
  test('nome pode quebrar linha e o valor não encolhe', () => {
    assert.match(css, /\.pend \.grow\{[^}]*min-width:0/); assert.match(css, /\.pend \.grow b[^}]*white-space:normal/); assert.match(css, /\.pend>b\{[^}]*flex:none/);
  });
});
describe('Painel: card vendido × recebido', () => {
  test('mostra vendido, recebido, a receber e percentual com barra', () => {
    assert.match(dash, /Vendido × recebido/); assert.match(dash, /d\.vendas/); assert.match(dash, /% recebido/);
  });
});
