'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const core = lê('js_core.html');
const modal = core.slice(core.indexOf('  modal(title'), core.indexOf('  /** Resolve true (confirmou)'));

describe('REG-025 — clique fora / X / Voltar com dados digitados pede confirmação antes de descartar', () => {
  test('a folha guarda uma foto dos campos ao abrir e compara ao tentar sair', () => {
    assert.match(modal, /const foto = /); assert.match(modal, /sujo\s*=/);
  });
  test('clique fora, botão X e botão Voltar passam pela pergunta quando há alteração', () => {
    assert.match(modal, /m\.onclick = e => \{[^}]*tenta\(/); assert.match(modal, /dismiss: \(\) =>/); assert.match(modal, /Sair sem salvar\?/);
    assert.match(modal, /Nav\.stay\(\{ ov: 1 \}\)/);
  });
  test('fechar por código (salvar/excluir) não pergunta', () => assert.match(modal, /const close = \(byUser, fromPop\)/));
  test('a janela de período não pergunta (data-noguard)', () => { assert.match(modal, /data-noguard/); assert.match(core, /data-noguard/); });
  test('a pergunta oferece "Continuar editando" e "Descartar"', () => { assert.match(modal, /Continuar editando/); assert.match(modal, /Descartar/); });
});
