'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');

describe('Ajustes: "Se pendente" cabe em uma linha no celular', () => {
  test('o seletor do contato usa o estilo compacto sem quebra de linha', () => {
    assert.match(lê('js_config.html'), /class="seg compact" data-f="contato_regra"/);
    assert.match(lê('css.html'), /\.seg\.compact button\{[^}]*white-space:nowrap[^}]*font-size:13px/);
  });
});
describe('Excluir categoria em uso: tela mostra onde está o uso', () => {
  const src = lê('js_categorias.html');
  test('consulta o uso antes de excluir e mostra exemplos, itens do catálogo e atalhos', () => {
    assert.match(src, /API\.call\('categorias\.uso'/); assert.match(src, /Não dá para excluir ainda/); assert.match(src, /data-ver/); assert.match(src, /Marcar como inativa/);
  });
});
