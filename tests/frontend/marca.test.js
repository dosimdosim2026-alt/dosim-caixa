'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFront } = require('../helpers/front');

const f = loadFront(['js_marca.html', 'js_core.html', 'js_sobre.html']);
const ev = c => f.eval(c);

describe('Marca FluxPlus — contraste e versão (a cor do logo nunca muda; muda só a versão)', () => {
  test('contraste: branco×preto = 21 e cor igual = 1', () => {
    assert.equal(Math.round(ev("Marca.contraste('#ffffff', '#000000')")), 21); assert.equal(ev("Marca.contraste('#4F46E5', '#4F46E5')"), 1);
  });
  test('tomSobre: fundo escuro → branco; fundo claro/amarelo → preto', () => {
    assert.equal(ev("Marca.tomSobre('#4F46E5')"), 'branco'); assert.equal(ev("Marca.tomSobre('#0A0E18')"), 'branco');
    assert.equal(ev("Marca.tomSobre('#FFD54F')"), 'preto'); assert.equal(ev("Marca.tomSobre('#ffffff')"), 'preto');
  });
  test('tomSobre aceita #rgb e cai em branco/índigo padrão se a cor for inválida', () => {
    assert.equal(ev("Marca.tomSobre('#fff')"), 'preto'); assert.equal(ev("Marca.tomPin('lixo')"), 'branco');
  });
  test('tomPin considera o degradê inteiro (cor da empresa → 55% escurecida): contraste ≥ 3:1 (elemento gráfico, WCAG 1.4.11) nas duas pontas', () => {
    for (const c of ['#BD647D', '#4F46E5', '#FFD54F', '#00A86B', '#F4C430', '#222222', '#E91E63']) {
      const t = ev(`Marca.tomPin('${c}')`), cor = t === 'branco' ? '#ffffff' : '#000000';
      const d = ev(`Marca.escurecer('${c}', 55)`);
      assert.ok(ev(`Marca.contraste('${cor}', '${c}')`) >= 3, `${c}: ${t} sobre a cor`);
      assert.ok(ev(`Marca.contraste('${cor}', '${d}')`) >= 3, `${c}: ${t} sobre o fim do degradê`);
    }
  });
  test('escurecer mistura com preto', () => { assert.equal(ev("Marca.escurecer('#FFFFFF', 50)"), '#808080'); assert.equal(ev("Marca.escurecer('#000000', 55)"), '#000000'); });
});

describe('Marca FluxPlus — SVG inline do kit', () => {
  test('símbolo: 4 peças (3 índigo + 1 turquesa) e nada de texto', () => {
    const s = ev("Marca.svg('sim')"); assert.equal((s.match(/class="fp-a"/g) || []).length, 3); assert.equal((s.match(/class="fp-b"/g) || []).length, 1);
    assert.match(s, /viewBox="0 0 1422 1422"/); assert.ok(!/class="fp-(t|p|s)"/.test(s));
  });
  test('horizontal sem assinatura: palavra Flux/Plus e sem a assinatura', () => {
    const s = ev("Marca.svg('hsem')"); assert.match(s, /fp-t/); assert.match(s, /fp-p/); assert.ok(!/class="fp-s"/.test(s)); assert.match(s, /viewBox="0 0 3961 1267"/);
  });
  test('horizontal com assinatura "by DevDias Tech Solutions"', () => { assert.match(ev("Marca.svg('hcom')"), /class="fp-s"/); });
  test('acessível: role=img e nome da marca com DevDias Tech Solutions', () => {
    for (const t of ['sim', 'hsem', 'hcom']) { const s = ev(`Marca.svg('${t}')`); assert.match(s, /role="img"/); assert.match(s, /aria-label="FluxPlus by DevDias Tech Solutions"/); }
  });
  test('tom monocromático só troca a classe (sem filtro, sombra ou opacidade)', () => {
    const s = ev("Marca.svg('hsem', 'branco')"); assert.match(s, /class="fp-svg fp-branco"/); assert.ok(!/filter|opacity|shadow/.test(s));
    assert.match(ev("Marca.svg('sim', 'preto')"), /fp-preto/);
  });
  test('tipo desconhecido cai no horizontal sem assinatura', () => { assert.match(ev("Marca.svg('xx')"), /viewBox="0 0 3961 1267"/); });
});

describe('Marca FluxPlus — onde aparece', () => {
  const splash = m => ev(`Splash.html(${JSON.stringify(m)})`);
  test('splash: assinatura completa no rodapé (no lugar do texto) e fundo neutro claro/escuro', () => {
    const t = splash({ empresa: 'DoSim Gestão', primary: '#9E4563' });
    assert.match(t, /sp-by[^>]*>\s*<svg[^>]*viewBox="0 0 3961 1267"/); assert.match(t, /class="fp-s"/); assert.ok(!/>by DevDias Tech Solutions</.test(t));
    assert.ok(!/data-t="dark"/.test(t)); assert.match(splash({ empresa: 'X', dark: true }), /data-t="dark"/);
  });
  test('splash sem marca guardada também leva a assinatura', () => { assert.match(splash({}), /class="fp-s"/); });
  test('Splash.lembrar guarda o tema resolvido (dark) para a próxima abertura', () => {
    let guardado; const g = loadFront(['js_marca.html', 'js_core.html'], { docProps: { documentElement: { dataset: { theme: 'dark' }, style: { setProperty() {} } } }, globals: { localStorage: { getItem: () => null, setItem: (_k, v) => { guardado = JSON.parse(v); } } } });
    g.eval("Splash.lembrar({ empresa: 'A', primary: '#123456' })");
    assert.equal(guardado.dark, true);
  });
  test('"Sobre o aplicativo": assinatura completa no topo, créditos mantidos', () => {
    const t = ev("sobreHtml(APP_INFO, null, 'Navegador (PWA)', false)");
    assert.match(t, /^\s*<div class="fp-sobre">\s*<svg/); assert.match(t, /class="fp-s"/); assert.match(t, /class="credito"/);
  });
});
