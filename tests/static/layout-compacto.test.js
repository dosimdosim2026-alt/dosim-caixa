'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), core = lê('js_core.html'), lanc = lê('js_lancamentos.html'), dash = lê('js_dashboard.html'), cat = lê('js_catalogo.html'), con = lê('js_contatos.html');

describe('REG-024 — layout compacto: cabeçalho com lupa (ícone SVG) + período, saldo em destaque, chips numa linha', () => {
  test('a lupa é um ícone SVG do próprio app, nunca emoji', () => {
    assert.match(core, /\bsearch:\s*'<path/); assert.match(core, /\bchev:\s*'<path/);   // conjunto Tabler: tudo SVG do app
    for (const s of [core, lanc, dash, cat, con]) assert.ok(!/🔍|🔎/.test(s), 'emoji de lupa');
  });
  test('topo() monta título + busca + período e é usado nas telas', () => {
    assert.match(core, /function topo\(/); assert.match(core, /class="pill"/); assert.match(core, /class="ib lupa"/);
    for (const [n, s] of [['lanç', lanc], ['painel', dash], ['catálogo', cat], ['contatos', con]]) assert.match(s, /topo\(/, n);
  });
  test('busca sempre à mão: Lançamentos, Catálogo e Contatos ganham a lupa; busca preenchida abre sozinha', () => {
    assert.match(lanc, /idBusca:\s*'l-busca'/); assert.match(cat, /idBusca:\s*'k-busca'/); assert.match(con, /idBusca:\s*'t-busca'/);
    assert.match(core, /busca\s*\?\s*' open'/);
  });
  test('no desktop o campo de busca fica sempre visível; no celular só o ícone até tocar', () => {
    assert.match(css, /\.sbox\{display:none/); assert.match(css, /\.sbox\.open\{display:flex/);
    assert.match(css, /@media\(min-width:900px\)\{[^}]*\.sbox\{display:flex/); assert.match(css, /\.lupa\{display:none\}/);
  });
  test('período: a pílula abre a janela com atalhos, mês e De/Até', () => {
    assert.match(core, /data-per/); assert.match(core, /id="p-mes"/); assert.match(core, /type="month"/);
    assert.match(core, /Store\.mes\s*=\s*mes/);
  });
  test('Lançamentos: cartão de saldo em destaque e chips de filtro em linha única que rola', () => {
    assert.match(lanc, /class="saldo-card"/); assert.match(lanc, /lancResumo\(/); assert.match(lanc, /Saldo realizado/); assert.match(lanc, /class="hs"/);
    assert.match(css, /\.saldo-card\{[^}]*linear-gradient/); assert.match(css, /\.hs\{[^}]*overflow-x:auto/); assert.match(css, /\.hs[^{]*\{[^}]*flex-wrap:nowrap/);
    assert.ok(!/class="tabs" data-f="tipo"/.test(lanc), 'abas antigas saíram');
    assert.ok(!/class="busca"/.test(lanc), 'linha inteira de busca saiu');
  });
  test('chips mantêm os filtros existentes (tipo, situação, entregas) e a situação ativa desliga ao tocar de novo', () => {
    assert.match(lanc, /data-f="tipo"/); assert.match(lanc, /data-f="situacao"/); assert.match(lanc, /data-entregas/);
    assert.match(lanc, /Lanc\.situacao\s*=\s*''/);
  });
  test('Painel: título + período no cabeçalho; sem subtítulo longo; Dia/Mês/Ano e ‹ › numa linha só', () => {
    assert.match(dash, /data-periodo/); assert.match(dash, /data-shift/); assert.match(dash, /class="seg pseg"/);
    assert.ok(!/Fechamento do caixa: o que foi pago/.test(dash), 'subtítulo ocupava uma linha inteira');
  });
  test('Lançamentos já não repete o título e o mês em duas linhas (monthBar fora da tela)', () => assert.ok(!/monthBar\(/.test(lanc)));
});
