'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), cfg = lê('js_config.html'), cat = lê('js_categorias.html'), cg = lê('js_catalogo.html'), ct = lê('js_contatos.html');
const desk = css.slice(css.indexOf('/*desktop-cadastros*/'), css.indexOf('@media(max-width:899px){/*layout-celular*/'));
describe('REG-028 — desktop das demais abas (não é o celular esticado)', () => {
  test('bloco desktop existe e só vale a partir de 900px', () => { assert.ok(desk.length > 80); assert.match(desk, /@media\(min-width:900px\)/); });
  test('abas Catálogo/Contatos/Categorias do celular somem no desktop (a barra lateral já tem)', () => assert.match(css, /\.subnav\{display:none\}/));
  test('listas de cadastros viram 2 colunas no desktop', () => {
    assert.match(desk, /\.list\.cols\{[^}]*grid-template-columns:repeat\(2/);
    for (const s of [cg, ct, cat]) assert.match(s, /class="list cols"/);
  });
  test('Ajustes: cartões em 2 colunas no desktop (sem estilo inline forçando 1 coluna)', () => {
    assert.ok(!/class="grid2" style=/.test(cfg)); assert.match(desk, /\.grid2\.cfg\{[^}]*grid-template-columns:repeat\(2/); assert.match(cfg, /class="grid2 cfg"/);
  });
  test('Ajustes: campos de cor não esticam (largura limitada)', () => assert.match(desk, /input\[type=color\]/));
  test('Categorias usa o cabeçalho compacto', () => assert.match(cat, /topo\(\{ titulo: 'Categorias'/));
});
