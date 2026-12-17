'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFront } = require('../helpers/front');

const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
function app(docProps) {
  const chamadas = [];
  const f = loadFront(['js_core.html', 'js_sobre.html'], { docProps: Object.assign({ querySelector: () => null }, docProps), globals: { Lanc: { form: (...a) => chamadas.push(a) } } });
  return { f, chamadas };
}
const tecla = (f, e) => f.eval(`(() => { let p = 0; App.atalho(Object.assign({ key: 'n', target: { tagName: 'DIV' }, preventDefault() { globalThis.__p = true; } }, ${JSON.stringify(e || {})})); return globalThis.__p === true; })()`);

describe('REG-052 — atalho N abre o novo lançamento, sem atrapalhar quem digita', () => {
  test('N sozinho, fora de campos e sem janela aberta: abre o formulário', () => {
    const { f, chamadas } = app(); assert.equal(tecla(f), true); assert.equal(chamadas.length, 1);
  });
  test('maiúscula também vale (Caps Lock)', () => { const { f, chamadas } = app(); tecla(f, { key: 'N' }); assert.equal(chamadas.length, 1); });
  test('digitando num campo (input, textarea, select): não abre', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) { const { f, chamadas } = app(); tecla(f, { target: { tagName: tag } }); assert.equal(chamadas.length, 0, tag); }
  });
  test('com Ctrl, ⌘ ou Alt (atalhos do navegador): não abre', () => {
    for (const m of ['ctrlKey', 'metaKey', 'altKey']) { const { f, chamadas } = app(); tecla(f, { [m]: true }); assert.equal(chamadas.length, 0, m); }
  });
  test('com janela aberta (.ov): não abre outra por cima', () => {
    const { f, chamadas } = app({ querySelector: sel => (sel === '.ov' ? {} : null) }); tecla(f); assert.equal(chamadas.length, 0);
  });
  test('outra tecla não faz nada', () => { const { f, chamadas } = app(); tecla(f, { key: 'x' }); assert.equal(chamadas.length, 0); });
});

describe('REG-052 — card "Atalhos de teclado" em Sobre lista os atalhos cadastrados', () => {
  test('lista N · Novo lançamento', () => {
    const { f } = app(); const html = f.eval("sobreHtml(APP_INFO, null, 'Navegador', true)");
    assert.match(html, /Atalhos de teclado/); assert.match(html, /<kbd>N<\/kbd><span>Novo lançamento<\/span>/);
  });
  test('um atalho novo acrescentado em ATALHOS aparece sozinho no card', () => {
    const { f } = app(); f.run("ATALHOS.push({ tecla: 'b', rotulo: 'B', texto: 'Buscar', acao() {} })");
    assert.match(f.eval("sobreHtml(APP_INFO, null, 'Navegador', true)"), /<kbd>B<\/kbd><span>Buscar<\/span>/);
  });
  test('no celular (sem mouse) o card some por CSS', () => assert.match(lê('css.html'), /@media\(hover:none\)\{\.atalhos\{display:none\}\}/));
});

describe('REG-051 — barra lateral: seções, botão Novo sem tecla, tema só com ícone', () => {
  test('módulos caem em Operação, Cadastros e Sistema', () => {
    const { f } = app();
    const s = f.eval(`[{ id: 'a' }, { id: 'b', group: 'mais', sec: 'cadastros' }, { id: 'c', sec: 'sistema' }].map(m => App.secao(m).t)`)
    ;
    assert.equal(JSON.stringify(s), JSON.stringify(['Operação', 'Cadastros', 'Sistema']));
  });
  test('Ajustes declara a seção Sistema', () => assert.match(lê('js_config.html'), /id: 'config'[^}]*sec: 'sistema'/));
  const core = lê('js_core.html'), aside = core.slice(core.indexOf('<aside class="side">'), core.indexOf('</aside>'));
  test('o botão Novo lançamento não mostra a tecla (só a função existe)', () => {
    const btn = aside.match(/<button class="btn primary side-new"[\s\S]*?<\/button>/)[0];
    assert.ok(!/kbd|<b>N<\/b>|>N</.test(btn), btn);
  });
  test('o tema é um botão só com ícones (sol e lua), sem rótulo escrito, com nome acessível', () => {
    const btn = aside.match(/<button class="ib theme-btn"[\s\S]*?<\/button>/)[0];
    assert.match(btn, /data-tema/); assert.match(btn, /aria-label="Alternar entre tema claro e escuro"/);
    assert.equal(btn.replace(/<button[^>]*>/, '').replace(/\$\{ico\('(sun|moon)'\)\}/g, '').replace('</button>', '').trim(), '');
  });
  test('alternar o tema grava nos Ajustes e desfaz se não conseguir gravar', () => {
    assert.match(core, /async alternar\(\)/); assert.match(core, /API\.call\('settings\.save'/); assert.match(core, /Não foi possível salvar o tema/);
  });
  test('o painel no desktop põe Dia | Mês | Ano na linha do título (celular: abaixo)', () => {
    const d = lê('js_dashboard.html'); assert.match(d, /act\.prepend\(barra\)/); assert.match(d, /cab\.after\(barra\)/); assert.match(d, /min-width:900px/);
  });
  test('estados vazios do painel têm ação (primeira venda, nova despesa) e as pílulas de relatório ficam de fora', () => {
    const d = lê('js_dashboard.html'); assert.match(d, /Registrar primeira venda/); assert.match(d, /Nova despesa/);
    assert.ok(!/Faturamento|Comparativo/.test(d), 'análises ficam para a aba Relatórios');
  });
  test('os centavos dos valores grandes ficam mais leves e o Saldo anima com eles', () => {
    assert.match(lê('js_dashboard.html'), /d\.saldo, brlM\)/); assert.match(lê('css.html'), /\.kpi b i\{[^}]*opacity:\.55/);
  });
});

describe('REG-053 — Fase B: variação e minigráfico só com dados reais', () => {
  const d = lê('js_dashboard.html');
  test('a variação só aparece com base anterior diferente de zero e some no intervalo livre', () => {
    assert.match(d, /if \(!d\.anterior \|\| !vsTxt \|\| !antes\) return ''/);
  });
  test('saída que sobe é ruim (vermelho); entrada e saldo que sobem são bons', () => {
    assert.match(d, /delta\(d\.saidas, d\.anterior\.saidas, false\)/); assert.match(d, /delta\(d\.entradas, d\.anterior\.entradas, true\)/);
  });
  test('o minigráfico usa a série real do gráfico e não desenha se tudo é zero', () => {
    assert.match(d, /d\.serie \|\| \[\]\)\.map\(x => x\.entradas - x\.saidas\)/); assert.match(d, /pts\.every\(v => v === 0\)\) return ''/);
  });
});
