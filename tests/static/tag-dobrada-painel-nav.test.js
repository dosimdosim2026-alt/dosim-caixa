'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), core = lê('js_core.html'), lanc = lê('js_lancamentos.html'), dash = lê('js_dashboard.html');
describe('REG-032 — etiqueta dobrada na borda superior (celular) e navegador único do Painel', () => {
  test('cada lançamento no celular tem a etiqueta dobrada (aba que passa a borda, dobra escura à esquerda)', () => {
    assert.ok((lanc.match(/\$\{tagSit\(l\)\}/g) || []).length >= 2, 'linha simples e venda com vários produtos'); assert.match(lanc, /<span class="tg \$\{t\.cls\}">/);
    assert.match(css, /\.tg\{[^}]*border-radius:0 0 9px 9px/); assert.match(css, /\.tg::before\{[^}]*clip-path/); assert.match(css, /\.tg::after\{[^}]*clip-path/);
  });
  test('a pílula de status solta na linha (que era cortada) saiu da linha pequena', () => {
    assert.ok(!/<i class="chip warn">\$\{rotSituacao\(l\.tipo\)\.aberto\}<\/i>/.test(lanc.slice(lanc.indexOf('const itemHtml'))));
  });
  test('no desktop a etiqueta some (a tabela já tem a coluna Situação)', () => assert.match(css, /\.list\.lanc \.tg\{display:none\}/));
  test('as etiquetas têm margem para a aba não encostar no cartão de cima', () => assert.match(css, /\.list\.lanc \.item\{[^}]*margin-top:1[0-9]px/));
  test('Painel: navegador único no cabeçalho (‹ período ▾ ›) e Dia/Mês/Ano em segmento largo', () => {
    assert.match(core, /class="pill navp"/); assert.match(dash, /nav: p !== 'intervalo'/); assert.match(dash, /class="seg pseg"/);
    assert.ok(!/class="plabel"/.test(dash)); assert.ok(!/class="pbar"/.test(dash));
  });
  test('as setas do navegador continuam navegando (data-shift) e o meio abre o período', () => { assert.match(core, /data-shift="-1"/); assert.match(core, /data-shift="1"/); assert.match(dash, /\[data-shift\]/); });
});
