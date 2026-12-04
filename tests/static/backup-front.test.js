'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const cfg = lê('js_config.html'), lanc = lê('js_lancamentos.html'), css = lê('css.html');
describe('REG-030 — Backup em Ajustes (manual e automático)', () => {
  test('cartão Backup usa as 4 rotas e o spinner de ação', () => {
    for (const r of ['backup.status', 'backup.agora', 'backup.auto', 'backup.baixar']) assert.match(cfg, new RegExp(r.replace('.', '\\.')));
    assert.match(cfg, /UI\.busy\([^)]*data-bk-agora|data-bk-agora[\s\S]{0,200}UI\.busy/); assert.match(cfg, /\} Backup agora</);
  });
  test('liga/desliga o automático e escolhe quantos dias guardar', () => { assert.match(cfg, /data-bk-auto/); assert.match(cfg, /data-bk-dias/); assert.match(cfg, /\[7, 14, 30, 60, 90\]/); });
  test('baixa o .xlsx por Blob (sem abrir janela do navegador) e lista os backups com links seguros', () => {
    assert.match(cfg, /new Blob/); assert.match(cfg, /rel="noopener"/); assert.match(cfg, /data-bk-baixar/); assert.match(cfg, /Baixar \.xlsx/);
  });
  test('mostra último backup, estado do automático e a explicação de como restaurar', () => { assert.match(cfg, /Último backup/); assert.match(cfg, /Como restaurar/); });
  test('falhas aparecem em toast/modal interno, nunca alert do navegador', () => assert.ok(!/alert\(|confirm\(/.test(cfg.replace(/UI\.confirm\(/g, ''))));
  test('Lançamentos: cartão Entregas compara com Abastecimento', () => { assert.match(lanc, /function lancAbastecimento\(/); assert.match(lanc, /Abastecimento/); assert.match(css, /\.k-abast/); });
});
describe('REG-039 — botões do Backup: rótulo curto, sem quebra de linha', () => {
  const cfg2 = fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', 'js_config.html'), 'utf8'), css2 = fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', 'css.html'), 'utf8');
  test('rótulos curtos e nunca em duas linhas', () => {
    assert.ok(!/Fazer backup agora|Baixar planilha \(/.test(cfg2));
    assert.match(css2, /\.bk-btns \.btn\{[^}]*white-space:nowrap/);
  });
  test('dois botões iguais lado a lado (grid) e empilham só em tela muito estreita', () => {
    assert.match(css2, /\.bk-btns\{display:grid;grid-template-columns:1fr 1fr/); assert.match(css2, /@media\(max-width:359px\)\{\.bk-btns\{grid-template-columns:1fr\}/);
  });
});
