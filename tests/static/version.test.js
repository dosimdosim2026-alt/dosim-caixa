'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const pkg = JSON.parse(lê('package.json')).version;
const gs = lê('apps-script/Version.gs'), tela = lê('apps-script/js_sobre.html'), sw = lê('pwa/sw.js'), log = lê('CHANGELOG.md');
const pega = (txt, re, nome) => { const m = txt.match(re); assert.ok(m, 'não achei ' + nome); return m[1]; };

describe('Versão única em todo lugar (o que o ⓘ mostra tem que ser o que está no ar)', () => {
  const vServidor = pega(gs, /APP_VERSAO_ = '([\d.]+)'/, 'APP_VERSAO_'), vTela = pega(tela, /versao: '([\d.]+)'/, 'APP_INFO.versao'), vSw = pega(sw, /VERSION = '([\d.]+)'/, 'sw VERSION');
  test('package.json = servidor (Version.gs) = tela (js_sobre.html) = service worker', () => {
    assert.equal(vServidor, pkg, 'Version.gs'); assert.equal(vTela, pkg, 'js_sobre.html'); assert.equal(vSw, pkg, 'sw.js');
  });
  test('a data da versão é a mesma no servidor, na tela e no CHANGELOG', () => {
    const dServidor = pega(gs, /APP_DATA_ = '([\d-]+)'/, 'APP_DATA_'), dTela = pega(tela, /data: '([\d-]+)'/, 'APP_INFO.data');
    const dLog = pega(log, new RegExp('^## \\[' + pkg.replace(/\./g, '\\.') + '\\] - ([\\d-]+)', 'm'), 'data no CHANGELOG');
    assert.equal(dServidor, dLog); assert.equal(dTela, dLog);
  });
  test('minServidor é uma versão válida e não passa da versão atual', () => {
    const min = pega(tela, /minServidor: '([\d.]+)'/, 'minServidor');
    const n = v => v.split('.').map(Number), [a, b] = [n(min), n(pkg)];
    assert.ok(a.length === 3 && !a.some(isNaN));
    assert.ok(a[0] < b[0] || (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && a[2] <= b[2]))), 'minServidor maior que a versão atual');
  });
  test('os créditos do desenvolvedor não podem sumir', () => {
    assert.match(tela, /desenvolvedor: 'DevDias Tech Solutions'/);
  });
  test('a rota pública auth.status informa a versão ao app', () => assert.match(lê('apps-script/Auth.gs'), /versao: APP_VERSAO_, data: APP_DATA_/));
});
