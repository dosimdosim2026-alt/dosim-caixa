'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), core = lê('js_core.html');
const mobile = css.slice(css.indexOf('@media(max-width:899px){/*layout-celular*/'));

describe('REG-023 — celular: só a lista rola; cabeçalho e barra inferior ficam fixos (sem "espremer")', () => {
  test('bloco mobile existe e trava a rolagem do documento', () => {
    assert.ok(mobile.length > 50);
    assert.match(mobile, /html,body\{[^}]*overflow:hidden/); assert.match(mobile, /overscroll-behavior:none/);
  });
  test('o app ocupa a janela visível (fixed/inset:0, sem vh) e o #view rola sozinho, sem propagar o arrasto', () => {
    assert.match(mobile, /\.app\{[^}]*position:fixed;inset:0/); assert.ok(!/100d?vh/.test(mobile), 'unidades vh variam no Android'); assert.match(mobile, /main#view\{[^}]*overflow-y:auto[^}]*overscroll-behavior-y:contain/);
  });
  test('cabeçalho e barra inferior saem do fluxo de rolagem (não são sticky/fixed no celular)', () => {
    assert.match(mobile, /\.top\{[^}]*position:static/); assert.match(mobile, /\.tabbar\{[^}]*position:static/); assert.match(mobile, /--topbar:0px/);
  });
  test('trocar de aba volta o topo da lista', () => assert.match(core, /v\.scrollTop\s*=\s*0/));
  test('a folha (sheet) também não propaga a rolagem', () => assert.match(css, /\.sheet\{[^}]*overscroll-behavior:contain/));
});

describe('Salvar: feedback de andamento', () => {
  test('UI.busy mostra spinner + texto, marca aria-busy, trava a folha e ignora toque duplo', () => {
    const b = core.slice(core.indexOf('async busy('), core.indexOf('/** Botões segmentados'));
    assert.match(b, /Salvando…/); assert.match(b, /Excluindo…/); assert.match(b, /aria-busy/); assert.match(b, /saving/); assert.match(b, /classList\.contains\('loading'\)/);
  });
  test('CSS do spinner, bloqueio e movimento reduzido', () => {
    assert.match(css, /\.btn\.loading/); assert.match(css, /\.spin\{/); assert.match(css, /\.ov\.saving/); assert.match(css, /prefers-reduced-motion[^}]*\{[^}]*\.spin/);
  });
});

describe('Sem zoom de pinça no celular (evita "zoom sem querer" que desalinha a tela)', () => {
  test('viewport trava o zoom e o CSS só permite arrastar', () => {
    for (const f of ['scripts/pwa-template.html', 'pwa/index.html', 'pwa/offline.html'])
      assert.match(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'), /maximum-scale=1, user-scalable=no/, f);
    assert.match(mobile, /touch-action:pan-x pan-y/);
  });
});
