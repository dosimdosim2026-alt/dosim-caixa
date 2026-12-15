'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

describe('Menu DoSim na planilha', () => {
  test('onOpen cria o menu com "Definir PIN de acesso" e "Endereço do aplicativo"', () => {
    const b = loadBackend(); b.run('onOpen()');
    assert.equal(b.ui.menus.length, 1); assert.equal(b.ui.menus[0].nome, 'DoSim');
    assert.deepEqual(b.ui.menus[0].itens.map(i => i[1]), ['definirPin', 'mostrarEndereco']);
  });
  test('as funções do menu existem de verdade (nome digitado errado = menu que não faz nada)', () => {
    const b = loadBackend();
    for (const fn of ['definirPin', 'mostrarEndereco']) assert.equal(b.run(`typeof ${fn}`), 'function', fn);
  });
  test('Endereço do aplicativo mostra o /exec; avisa quando for /dev; e explica quando não há implantação', () => {
    const b = loadBackend({});
    b.ctx.ScriptApp = { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/AKfycbX/exec' }) }; b.run('mostrarEndereco()');
    assert.match(b.ui.alertas[0][1], /AKfycbX\/exec/); assert.ok(!/\/dev/.test(b.ui.alertas[0][1]));
    b.ctx.ScriptApp = { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/AKfycbX/dev' }) }; b.run('mostrarEndereco()');
    assert.match(b.ui.alertas[1][1], /endereço de teste/);
    b.ctx.ScriptApp = { getService: () => ({ getUrl: () => '' }) }; b.run('mostrarEndereco()');
    assert.match(b.ui.alertas[2][1], /Nova implantação/);
    b.ctx.ScriptApp = {}; b.run('mostrarEndereco()'); assert.match(b.ui.alertas[3][1], /Nova implantação/);
  });
});


describe('REG-055 — Definir PIN de acesso pelo menu (cliente não mexe em Propriedades do script)', () => {
  const pin = b => b.run("PropertiesService.getScriptProperties().getProperty('APP_PIN')");
  test('PIN válido é gravado e o app passa a exigir o PIN', () => {
    const b = loadBackend({}); b.ui.respostas.push({ botao: 'OK', texto: ' 482913 ' }); b.run('definirPin()');
    assert.equal(pin(b), '482913'); assert.match(b.ui.alertas[0][0], /PIN definido/);
  });
  test('o aviso final não repete o PIN digitado', () => {
    const b = loadBackend({}); b.ui.respostas.push({ botao: 'OK', texto: '482913' }); b.run('definirPin()');
    assert.ok(!/482913/.test(b.ui.alertas[0][1]));
  });
  test('cancelar não grava nada', () => {
    const b = loadBackend({}); b.ui.respostas.push({ botao: 'CANCEL', texto: '482913' }); b.run('definirPin()');
    assert.ok(!pin(b)); assert.equal(b.ui.alertas.length, 0);
  });
  test('recusa letras, curto, longo e PIN óbvio, sem gravar', () => {
    for (const ruim of ['abc123', '12345', '1234567890123', '123456', '000000', '654321', '12 34 56', '']) {
      const b = loadBackend({}); b.ui.respostas.push({ botao: 'OK', texto: ruim }); b.run('definirPin()');
      assert.ok(!pin(b), 'gravou "' + ruim + '"'); assert.match(b.ui.alertas[0][0], /PIN não aceito/);
    }
  });
  test('quando já existe PIN, a janela avisa que vai substituir e o novo vale', () => {
    const b = loadBackend({ props: { APP_PIN: '111222' } }); b.ui.respostas.push({ botao: 'OK', texto: '905817' }); b.run('definirPin()');
    assert.match(b.ui.prompts[0][1], /substitui/); assert.equal(pin(b), '905817');
  });
});
