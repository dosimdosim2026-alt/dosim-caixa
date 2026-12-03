'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), core = lê('js_core.html'), dash = lê('js_dashboard.html');
describe('REG-031 — esqueleto de carregamento e contagem do Saldo do mês', () => {
  test('carregar uma tela mostra esqueleto com o formato final (não o texto "Carregando…")', () => {
    assert.ok(!/\.busy::after\{content:'Carregando/.test(css)); assert.match(css, /\.skel\{/); assert.match(css, /@keyframes shimmer/);
    assert.match(core, /class="skel"/);
  });
  test('o conteúdo entra antes do esqueleto e ele sai ao terminar (ou ao falhar)', () => {
    assert.match(core, /insertBefore\(.*, sk\)/); assert.match(core, /sk\.remove\(\)/);
  });
  test('quem prefere menos movimento não vê animação', () => { assert.match(css, /prefers-reduced-motion:reduce\)\{[^}]*\.skel/); assert.match(core, /prefers-reduced-motion: reduce/); });
  test('só o Saldo do mês conta: UI.countUp existe e o painel o usa no cartão principal', () => {
    assert.match(core, /UI\.countUp = function \(el, valor/); assert.match(dash, /UI\.countUp\(/);
    assert.equal((dash.match(/UI\.countUp\(/g) || []).length, 1, 'apenas um número anima');
  });
  test('o número final é sempre o exato (arredondado só durante a animação)', () => assert.match(core, /el\.textContent = fmt\(valor\)/));
});
