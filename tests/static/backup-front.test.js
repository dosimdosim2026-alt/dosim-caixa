'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const cfg = lê('js_config.html'), lanc = lê('js_lancamentos.html'), css = lê('css.html');
describe('REG-030 — Backup em Ajustes (manual e automático)', () => {
  test('cartão Backup usa as 4 rotas e o spinner de ação', () => {
    for (const r of ['backup.status', 'backup.agora', 'backup.auto', 'backup.baixar']) assert.match(cfg, new RegExp(r.replace('.', '\\.')));
    assert.match(cfg, /UI\.busy\([^)]*data-bk-agora|data-bk-agora[\s\S]{0,200}UI\.busy/); assert.match(cfg, /Fazer backup agora/);
  });
  test('liga/desliga o automático e escolhe quantos dias guardar', () => { assert.match(cfg, /data-bk-auto/); assert.match(cfg, /data-bk-dias/); assert.match(cfg, /\[7, 14, 30, 60, 90\]/); });
  test('baixa o .xlsx por Blob (sem abrir janela do navegador) e lista os backups com links seguros', () => {
    assert.match(cfg, /new Blob/); assert.match(cfg, /rel="noopener"/); assert.match(cfg, /data-bk-baixar/); assert.match(cfg, /Baixar planilha/);
  });
  test('mostra último backup, estado do automático e a explicação de como restaurar', () => { assert.match(cfg, /Último backup/); assert.match(cfg, /Como restaurar/); });
  test('falhas aparecem em toast/modal interno, nunca alert do navegador', () => assert.ok(!/alert\(|confirm\(/.test(cfg.replace(/UI\.confirm\(/g, ''))));
  test('Lançamentos: cartão Entregas compara com Abastecimento', () => { assert.match(lanc, /function lancAbastecimento\(/); assert.match(lanc, /Abastecimento/); assert.match(css, /\.k-abast/); });
});
