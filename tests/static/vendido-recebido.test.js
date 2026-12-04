'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const dash = lê('js_dashboard.html'), css = lê('css.html');
describe('REG-036 — cartão Vendido × recebido em uma linha, com % na barra e legenda no ícone ⓘ', () => {
  test('percentual dentro da barra e sem texto "● Recebido · 34,4%" na legenda', () => {
    assert.match(dash, /<em>\$\{pctTxt\}<\/em>/); assert.ok(!/Recebido · \$\{/.test(dash));
  });
  test('legenda com 3 colunas numa linha (grid) e filete vertical entre elas', () => {
    assert.match(css, /\.vr-leg\{display:grid;grid-template-columns:repeat\(3/); assert.match(css, /\.vr-leg span\+span::before/);
    assert.match(css, /\.vr-leg b\{[^}]*white-space:nowrap/);
  });
  test('texto longo saiu do rodapé: vai para o tooltip do ícone no canto inferior direito', () => {
    assert.ok(!/<\/div>`}<small>Pela data da venda: inclui/.test(dash)); assert.match(dash, /data-vr-info/); assert.match(dash, /class="vr-tip"/);
  });
  test('desktop: legenda aparece ao passar o mouse; celular: ao tocar (classe open) e fecha tocando fora', () => {
    assert.match(css, /@media\(hover:hover\)\{\.vr-foot:hover \.vr-tip/); assert.match(css, /\.vr-foot\.open \.vr-tip/);
    assert.match(dash, /classList\.toggle\('open'/); assert.match(dash, /document\.addEventListener\('click', function fecha/);
  });
  test('desktop tem tamanhos próprios (barra e valores maiores)', () => assert.match(css, /@media\(min-width:900px\)\{\.vr-bar\{height:26px\}/));
});
describe('REG-037 — ícone de abastecimento é uma bomba de combustível, inteira no quadro', () => {
  const core = lê('js_core.html'), lanc = lê('js_lancamentos.html');
  test('usa o ícone fuel (não a gota) no cartão Abastecimento', () => { assert.match(core, /fuel:'<path/); assert.match(lanc, /ico\('fuel'\)\} Abastecimento/); assert.ok(!/ico\('drop'\)/.test(lanc)); });
  test('o desenho cabe no quadro 24×24 (nada cortado)', () => { const m = core.match(/fuel:'([^']+)'/)[1]; (m.match(/-?\d+(\.\d+)?/g) || []).forEach(n => assert.ok(Math.abs(+n) <= 24)); });
});
