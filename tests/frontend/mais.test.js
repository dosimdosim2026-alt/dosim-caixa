'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFullApp } = require('../helpers/front');
const app = loadFullApp();
const core = fs.readFileSync(path.join(__dirname, '../../apps-script/js_core.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../../apps-script/css.html'), 'utf8');

describe('REG-063 — aba "Mais" abre uma tela de atalhos (sem abas lado a lado)', () => {
  test('a tela de atalhos lista só o que não está na barra, em seções: Cadastros primeiro, depois Análise', () => {
    const el = app.run("App.hubHtml('mais')");
    assert.ok(el.indexOf('Cadastros') < el.indexOf('Análise'));
    ['catalogo', 'contatos', 'categorias', 'relatorios'].forEach(id => assert.ok(el.includes(`data-go="${id}"`), id));
    ['dashboard', 'lancamentos', 'extrato', 'config'].forEach(id => assert.ok(!el.includes(`data-go="${id}"`), `${id} já está na barra`));
    assert.match(el, /Resultado, categorias e MEI/);
  });
  test('a aba "Mais" da barra aponta para o grupo (tela de atalhos) e não para um módulo', () => {
    assert.match(core, /data-id="\$\{m\.group\}" data-group="\$\{m\.group\}"/);
    assert.equal(app.run("App.mods.some(m => m.id === 'mais')"), false);
  });
  test('páginas do grupo ganham seta de voltar para Mais, sem as abas antigas lado a lado', () => {
    assert.match(core, /class="mback" data-go="\$\{this\.cur\.group\}"/); assert.ok(!/subnav/.test(core) && !/subnav/.test(css));
    assert.match(css, /\.mback\{display:none\}/);   // no computador o menu lateral já tem tudo
  });
  test('todo módulo do grupo tem uma linha de apoio no atalho', () => {
    assert.deepEqual(app.run("App.mods.filter(m => m.group === 'mais' && !m.desc).map(m => m.id)"), []);
  });
});
