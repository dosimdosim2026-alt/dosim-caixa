'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const core = lê('apps-script/js_core.html'), css = lê('apps-script/css.html'), auth = lê('apps-script/js_auth.html'), index = lê('apps-script/index.html');

describe('Assinatura FluxPlus — estrutura (primeira atualização da plataforma base)', () => {
  test('js_marca é incluído no index.html antes do js_core (Splash usa Marca ao carregar)', () => {
    const l = [...index.matchAll(/include\('([a-z_]+)'\)/g)].map(m => m[1]);
    assert.ok(l.includes('js_marca')); assert.ok(l.indexOf('js_marca') < l.indexOf('js_core'));
  });
  test('o PWA recebe o módulo na build', () => assert.match(lê('pwa/index.html'), /const Marca = \{/));
  test('computador: horizontal sem assinatura sob "Novo lançamento", dentro da barra lateral', () => {
    assert.match(core, /<aside class="side">[\s\S]*data-new[\s\S]*<div class="fp-by">\$\{Marca\.svg\('hsem'\)\}<\/div><\/aside>/);
  });
  test('celular: símbolo no canto direito do cabeçalho, sem botão ⓘ no topo (REG do "Sobre" em Ajustes)', () => {
    const header = core.match(/<header class="top">[\s\S]*?<\/header>/)[0];
    assert.match(header, /<span class="fp-sym">\$\{Marca\.svg\('sim'\)\}<\/span>/); assert.ok(!/data-info/.test(header));
  });
  test('PIN: versão mono pelo contraste com a cor da empresa, abaixo do cartão', () => {
    assert.match(auth, /Marca\.tomPin\(/); assert.match(auth, /class="fp-lock">\$\{Marca\.svg\('hsem', Marca\.tomPin\(/);
  });
  test('CSS: cores do kit por classe (claro/escuro), mono, e posições', () => {
    for (const s of ['.fp-a{', '.fp-b{', '.fp-t{', '.fp-p{', '.fp-s{', '.fp-branco', '.fp-preto', '.fp-by', '.fp-sym', '.fp-lock', '.fp-sobre', '[data-theme=dark]', '.splash[data-t=dark]'])
      assert.ok(css.includes(s), s);
    assert.match(css, /\.fp-by\s*\{[^}]*\.fp-by svg\s*\{[^}]*width:116px|\.fp-by svg\{[^}]*width:116px/);
    assert.match(css, /\.fp-sym svg\{[^}]*width:28px/); assert.match(css, /\.fp-lock svg\{[^}]*width:132px/); assert.match(css, /\.fp-sobre svg\{[^}]*width:210px/);
  });
  test('splash com fundo neutro (sem o bege antigo) e sem filtro/sombra no logo da plataforma', () => {
    assert.ok(!/#FBF5F2/i.test(css)); const fp = css.split('\n').filter(l => /\.fp-/.test(l)).join('\n');
    assert.ok(!/filter|drop-shadow|opacity/.test(fp));
  });
  test('o módulo gerado vem do kit: sem texto solto, sem <img>/arquivo externo', () => {
    const m = lê('apps-script/js_marca.html'); assert.ok(!/<img|https?:\/\//.test(m.replace(/xmlns="[^"]+"/g, '')));
  });
});

describe('Assinatura FluxPlus — PWA (ícones, manifesto, título)', () => {
  const man = JSON.parse(lê('pwa/manifest.webmanifest'));
  test('manifesto com o nome da plataforma e cores do kit', () => {
    assert.match(man.name, /FluxPlus/); assert.match(man.short_name, /FluxPlus/); assert.equal(man.theme_color.toUpperCase(), '#161B31'); assert.equal(man.background_color.toUpperCase(), '#161B31');
  });
  test('tela offline e modelo da página com o nome FluxPlus (sem DoSim)', () => {
    for (const f of ['pwa/offline.html', 'scripts/pwa-template.html']) { const t = lê(f); assert.match(t, /FluxPlus/, f); assert.ok(!/DoSim/.test(t), f + ' ainda cita DoSim'); }
  });
  test('ícones do kit (192/512 e maskable) existem e são PNG', () => {
    for (const n of ['icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png'])
      assert.equal(fs.readFileSync(path.join(ROOT, 'pwa', 'icons', n)).slice(1, 4).toString(), 'PNG', n);
  });
});
