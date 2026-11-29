'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const core = lê('apps-script/js_core.html'), config = lê('apps-script/js_config.html');

describe('"Sobre o aplicativo" fica em Ajustes (como nos apps profissionais), não no cabeçalho do celular', () => {
  test('o cabeçalho do celular não tem mais o botão ⓘ', () => {
    const header = core.match(/<header class="top">[\s\S]*?<\/header>/);
    assert.ok(header, 'não achei o cabeçalho'); assert.ok(!/data-info/.test(header[0]));
  });
  test('Ajustes tem o item "Sobre o aplicativo" com a versão, que abre a janela Sobre', () => {
    assert.match(config, /data-info/); assert.match(config, /Sobre o aplicativo/); assert.match(config, /APP_INFO\.versao/);
  });
  test('no computador a barra lateral continua com "Sobre o app"', () => assert.match(core, /<aside class="side">[\s\S]*data-info[\s\S]*Sobre o app/));
  test('mensagem de erro não manda mais "tocar em ⓘ" no topo', () => assert.ok(!/toque em ⓘ/.test(core)));
});
