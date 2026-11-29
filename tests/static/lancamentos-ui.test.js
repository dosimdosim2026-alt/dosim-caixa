'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const lanc = lê('apps-script/js_lancamentos.html'), dash = lê('apps-script/js_dashboard.html'), css = lê('apps-script/css.html'), core = lê('apps-script/js_core.html');

describe('Lançamentos — filtros: abas (tipo) + chips com contagem (situação)', () => {
  test('o tipo é uma barra de abas e a situação são chips, não mais duas barras iguais', () => {
    assert.match(lanc, /class="tabs" data-f="tipo"/); assert.match(lanc, /class="chips" data-f="situacao"/);
    assert.ok(!/class="seg" data-f="situacao"/.test(lanc)); assert.ok(!/class="seg" data-f="tipo"><button data-v="">Todos/.test(lanc));
  });
  test('rótulos claros: "Tudo" nas abas e contagens nos chips', () => {
    assert.match(lanc, /<button data-v="">Tudo<\/button>/); assert.match(lanc, /Todas \$\{/); assert.match(lanc, /\$\{rs\.aberto\} \$\{/); assert.match(lanc, /\$\{rs\.chipPago\} \$\{/);
  });
  test('o CSS tem .tabs e .chips e o bindSeg também liga esses grupos', () => {
    assert.match(css, /\.tabs\{/); assert.match(css, /\.chips\{/); assert.match(core, /\.tabs\[data-f\]/); assert.match(core, /\.chips\[data-f\]/);
  });
});

describe('Painel — contas a pagar/receber mostram o nome inteiro de quem deve/recebe', () => {
  test('o nome do contato é uma linha própria, em destaque, e o item pode quebrar linha', () => {
    assert.match(dash, /class="pessoa"/); assert.match(css, /\.item \.pessoa\{[^}]*white-space:normal/);
  });
});

describe('Lançamento de entrada — taxa de entrega', () => {
  test('o formulário tem o checkbox e o campo do valor da taxa (venda nova ou editada; não em parcela)', () => {
    assert.match(lanc, /id="f-entrega"/); assert.match(lanc, /Será entregue/); assert.match(lanc, /id="f-entv"[^>]*data-money/); assert.match(lanc, /!ehParcela && !s\.venda_id \? `<label class="chk" id="f-ent-w"/);
  });
  test('a taxa é enviada ao servidor e a lista de categorias é recarregada', () => {
    assert.match(lanc, /entrega_valor:/); assert.match(lanc, /Store\.categorias = await API\.call\('categorias\.list'\)/);
  });
  test('o checkbox some em saída e em venda parcelada', () => assert.match(lanc, /ent\(\) && !s\.parcelado/));
});
