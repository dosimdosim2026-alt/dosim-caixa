'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFront } = require('../helpers/front');

const f = loadFront(['js_core.html']);
const html = m => f.eval(`Splash.html(${JSON.stringify(m)})`);

describe('Tela de abertura (splash) — conteúdo', () => {
  test('mostra o nome (1ª palavra em destaque), o slogan e a assinatura DevDias', () => {
    const t = html({ empresa: 'DoSim Gestão', slogan: 'Seu negócio doce, organizado', primary: '#9E4563' });
    assert.match(t, /<b>DoSim<\/b>/); assert.match(t, /Gestão/); assert.match(t, /Seu negócio doce, organizado/); assert.match(t, /DevDias Tech Solutions/);
    assert.match(t, /--sp:#9E4563/);
  });
  test('sem marca guardada (1ª abertura): só a barra de carregamento, sem nome nem logo', () => {
    const t = html({}); assert.ok(!/sp-name/.test(t)); assert.ok(!/sp-logo/.test(t)); assert.match(t, /sp-bar/);
  });
  test('usa a logo quando existe; senão a inicial do nome', () => {
    assert.match(html({ empresa: 'DoSim', logo: 'https://x.com/l.png' }), /<img src="https:\/\/x\.com\/l\.png"/);
    assert.match(html({ empresa: 'DoSim' }), /sp-logo[^>]*>D</);
  });
  test('texto vindo da configuração é escapado e cor inválida cai no padrão', () => {
    const t = html({ empresa: '<img src=x onerror=alert(1)>', slogan: '"><script>', primary: 'red;background:url(x)' });
    assert.ok(!/<img src=x/.test(t)); assert.ok(!/<script>/.test(t)); assert.ok(!/red;background/.test(t)); assert.match(t, /--sp:#4F46E5/);
  });
});
