'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const core = lê('apps-script/js_core.html'), css = lê('apps-script/css.html'), config = lê('apps-script/js_config.html'), auth = lê('apps-script/js_auth.html');

describe('Tela de abertura (splash) e nome "DoSim Gestão"', () => {
  test('a splash aparece ao abrir e some quando o app termina de carregar (e nunca fica presa)', () => {
    assert.match(core, /Splash\.show\(\)/); assert.match(core, /Splash\.lembrar\(Store\.config\)/);
    assert.match(core, /this\.shell\(\); Theme\.apply\(Store\.config\);[^\n]*Splash\.hide\(\)/);
    assert.match(core, /Erro ao iniciar[^\n]*[\s\S]{0,80}Splash\.hide\(\)/); assert.match(core, /setTimeout\(\(\) => this\.hide\(\), 6000\)/);
  });
  test('a tela do PIN não fica escondida atrás da splash', () => assert.match(auth, /prompt\(brand\) \{\s*Splash\.hide\(\)/));
  test('CSS da splash: tela cheia, barra animada e respeita "reduzir movimento"', () => {
    assert.match(css, /\.splash\{position:fixed;inset:0/); assert.match(css, /@keyframes spbar/); assert.match(css, /prefers-reduced-motion/);
  });
  test('Ajustes tem o campo de slogan, que alimenta a splash', () => { assert.match(config, /id="s-slg"/); assert.match(config, /'s-slg': 'slogan'/); });
  test('PWA e manifesto se chamam "FluxPlus" (nome da plataforma; a empresa personaliza dentro do app)', () => {
    assert.equal(JSON.parse(lê('pwa/manifest.webmanifest')).name, 'FluxPlus');
    assert.match(lê('scripts/pwa-template.html'), /<title>FluxPlus<\/title>/);
  });
});
