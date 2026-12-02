'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const lanc = lê('apps-script/js_lancamentos.html'), dash = lê('apps-script/js_dashboard.html'), css = lê('apps-script/css.html'), core = lê('apps-script/js_core.html');

describe('Lançamentos — filtros: abas (tipo) + chips com contagem (situação)', () => {
  test('tipo e situação são grupos de chips numa linha que rola (layout compacto)', () => {
    assert.match(lanc, /class="chips" data-f="tipo"/); assert.match(lanc, /class="chips" data-f="situacao"/);
    assert.ok(!/class="seg" data-f="situacao"/.test(lanc)); assert.ok(!/class="seg" data-f="tipo"><button data-v="">Todos/.test(lanc));
  });
  test('rótulos claros: "Tudo" no tipo e contagens nos chips', () => {
    assert.match(lanc, /<button data-v="">Tudo<\/button>/); assert.match(lanc, /\$\{rs\.aberto\} \$\{/); assert.match(lanc, /\$\{rs\.chipPago\} \$\{/);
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
    assert.match(lanc, /entrega_valor:/); assert.match(lanc, /recarregar\(\{ categorias: !!entrega/);
  });
  test('o checkbox some em saída e em venda parcelada', () => assert.match(lanc, /ent\(\) && !s\.parcelado/));
});
