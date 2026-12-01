'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const src = lê('js_lancamentos.html');

describe('Situação (Recebido/A receber, Pago/A pagar) sem marcação padrão', () => {
  test('lançamento novo começa sem situação escolhida', () => assert.match(src, /status: '', valor: ''/));
  test('salvar sem escolher é barrado com aviso interno e destaque no seletor', () => {
    assert.match(src, /!s\.parcelado && !s\.status/); assert.match(src, /Selecione se está/); assert.match(src, /classList\.add\('need'\)/);
    assert.match(lê('css.html'), /\.seg\.need\{/);
  });
  test('parcelado continua forçando "em aberto" (não exige escolha)', () => assert.match(src, /if \(on && s\.status !== 'pendente'\)/));
});
describe('Lançamentos listados pela data da venda', () => {
  test('a tela pede a lista por venda e o rótulo da data diz venda/compra', () => {
    assert.match(src, /por: 'venda'/); assert.match(src, /Data da venda/); assert.match(src, /Data da compra/);
  });
});
