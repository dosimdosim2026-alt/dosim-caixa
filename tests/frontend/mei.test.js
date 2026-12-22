'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lanc = fs.readFileSync(path.join(__dirname, '../../apps-script/js_lancamentos.html'), 'utf8');
const cfg = fs.readFileSync(path.join(__dirname, '../../apps-script/js_config.html'), 'utf8');
const core = fs.readFileSync(path.join(__dirname, '../../apps-script/js_core.html'), 'utf8');

describe('REG-060 — formulários: nada vem marcado por padrão e campos do RMRB', () => {
  test('nenhum campo de escolha tem valor padrão (forma, tipo, parcelas, categoria)', () => {
    assert.match(lanc, /tipo: '', data: today\(\)/);            // Entrada/Saída: quem lança escolhe
    assert.match(lanc, /forma: '', item_id/); assert.match(lanc, /nparc: ''/);
    assert.ok(!/forma: 'pix'/.test(lanc)); assert.ok(!/\|\| 'pix'/.test(lanc)); assert.ok(!/s\.nparc \|\| 3/.test(lanc));
    assert.ok(!/opts\[0\] \? opts\[0\]\.id/.test(lanc));        // categoria não é mais a primeira da lista
    assert.match(lanc, /const SELECIONE = '<option value="">Selecione…<\/option>'/);
    assert.ok(!/=== 'pix' \? 'selected'/.test(core) && !/item\.forma \|\| 'pix'/.test(core));
  });
  test('o formulário só aparece depois de escolher Entrada ou Saída', () => {
    assert.match(lanc, /<div id="f-rest" \$\{s\.tipo \? '' : 'hidden'\}>/); assert.match(lanc, /el\('f-rest'\)\.hidden = false/);
  });
  test('salvar exige categoria e forma escolhidas, e parcelas quando parcelado', () => {
    assert.match(lanc, /Selecione a categoria\./); assert.match(lanc, /Selecione o número de parcelas\./); assert.match(lanc, /Selecione a ' \+ \(ent\(\) \? 'forma de recebimento\.'/);
    assert.match(lanc, /Selecione a forma de recebimento\./);
  });
  test('campos de nota fiscal: entrada exige tipo de receita e nota; saída é opcional', () => {
    assert.match(lanc, /const meiHtml = pre =>/); assert.match(lanc, /Essa receita é de/); assert.ok(!/Natureza da compra/.test(lanc));
    assert.match(lanc, /Emitiu nota fiscal\?/); assert.match(lanc, /Número da nota fiscal \(opcional\)/);
    assert.match(lanc, /meiExige\(box, 'f', ent\(\)\)/); assert.match(lanc, /meiExige\(box, 'v', true\)/);
    assert.match(lanc, /meiOn = \(\) => Store\.config\.mei_ativo === '1'/);
  });
  test('sem campo repetido: tipo de receita só é perguntado se a CATEGORIA ainda não tem; número da nota só aparece se emitiu', () => {
    assert.match(lanc, /const meiCat = /); assert.match(lanc, /pergunta = ent && !!c && !\(c\.mei_natureza === 'produto'/);
    assert.match(lanc, /el\('nat-w'\)\.hidden = !pergunta/); assert.match(lanc, /el\('nfn-w'\)\.hidden = ent && el\('nf'\)\.value !== 'sim'/);
    assert.match(lanc, /<option value="nao" selected>Não<\/option>/);
    const cats = require('fs').readFileSync(require('path').join(__dirname, '../../apps-script/js_categorias.html'), 'utf8');
    assert.match(cats, /id="c-mei"/); assert.match(cats, /mei_natureza: s\.tipo === 'entrada'/);
    assert.match(lanc, /nf: ent \? \(el\('nfn'\)\.value\.trim\(\) \? 'sim'/);
  });
  test('Ajustes: Controle MEI com limite anual configurável', () => {
    assert.match(cfg, /<h3>Controle MEI<\/h3>/); assert.match(cfg, /data-f="mei_ativo"/); assert.match(cfg, /id="s-mei"/); assert.match(cfg, /'s-mei': 'mei_limite'/);
  });
});
