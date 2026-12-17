'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFullApp } = require('../helpers/front');

const app = loadFullApp();
const j = c => JSON.parse(app.run(`JSON.stringify(${c})`));
const mes = (o = {}) => Object.assign({ mes: '2026-12', prod_sem: 5820, serv_sem: 0, prod_com: 3100, serv_com: 1450, sem_class: 0, total: 10370, acumulado: 71240, pct: 87.9, compras_qtd: 7, compras_valor: 2915 }, o);
const mei = (o = {}) => Object.assign({ ano: '2026', ativo: true, limite: 81000, meses: [mes()], total_ano: 71240, pct: 87.9, restante: 9760, media_mensal: 5937, projecao: 71240, sem_classificar: 0 }, o);
const poe = m => app.run(`Rel.mei = ${JSON.stringify(m)}; Rel.mesRmrb = '2026-12'; Store.config = { empresa: 'Doces da Ana', mei_ativo: '1' };`);

describe('REG-061 — tela Relatórios', () => {
  test('MEI: mostra o percentual, o aviso acima de 80% e o RMRB do mês com as 4 linhas e o total', () => {
    poe(mei()); const h = app.run('Rel.meiHtml()');
    assert.match(h, /87,9%/); assert.match(h, /Atenção · acima de 80%/); assert.match(h, /width:87\.9%/);
    ['sem</b> nota fiscal', 'com</b> nota fiscal'].forEach(t => assert.ok(h.includes(t)));
    assert.match(h, /R\$\s?5\.820,00/); assert.match(h, /R\$\s?10\.370,00/); assert.match(h, /7 notas/); assert.match(h, /Ainda cabe no ano/);
  });
  test('MEI: acima do limite muda o aviso e o rótulo; sem limite pede para informar em Ajustes', () => {
    poe(mei({ pct: 104.2, restante: -3400, total_ano: 84400 })); assert.match(app.run('Rel.meiHtml()'), /Acima do limite/); assert.match(app.run('Rel.meiHtml()'), /Passou do limite em/);
    poe(mei({ limite: null, pct: null, restante: null })); assert.match(app.run('Rel.meiHtml()'), /Informar limite/);
  });
  test('REG-062: MEI sem limite (limite/pct ausentes, nulos ou zero) não quebra e mostra convite amigável', () => {
    [{ limite: null, pct: null }, { limite: undefined, pct: undefined, restante: undefined }, { limite: 0, pct: 0 }].forEach(o => {
      poe(mei(Object.assign({ meses: [mes({ pct: undefined })] }, o))); const h = app.run('Rel.meiHtml()');
      assert.match(h, /Informar limite/); assert.match(h, /Quase lá/); assert.ok(!/undefined|NaN/.test(h));
    });
  });
  test('REG-062: falha ao abrir uma tela mostra mensagem amigável com Tentar de novo', () => {
    assert.match(require('fs').readFileSync(require('path').join(__dirname, '../../apps-script/js_core.html'), 'utf8'), /Ops, não conseguimos abrir esta tela[\s\S]*data-retry/);
  });
  test('MEI desativado: explica e leva para Ajustes; entrada sem classificação aparece em destaque', () => {
    poe(mei({ ativo: false })); assert.match(app.run('Rel.meiHtml()'), /Controle MEI está desativado/);
    poe(mei({ meses: [mes({ sem_class: 30, total: 10400 })] })); assert.match(app.run('Rel.meiHtml()'), /Sem classificação/);
  });
  test('resumo para copiar traz o mês, as 4 linhas e o total', () => {
    poe(mei()); const t = app.run('Rel.rmrbTexto()');
    assert.match(t, /RECEITAS BRUTAS — Dezembro de 2026/); assert.match(t, /Comércio\/indústria sem nota fiscal: R\$\s?5\.820,00/); assert.match(t, /Total do mês: R\$\s?10\.370,00/);
  });
  test('variação: subir saída é ruim; sem período anterior não mostra nada; desligar comparação esconde', () => {
    app.run("Rel.comparar = true; Rel.per = 'ano'; Rel.ano = '2026'");
    assert.match(app.run('Rel.delta(120, 100)'), /class="r-dl up"[^>]*>▲ 20%/); assert.match(app.run('Rel.delta(120, 100, true)'), /r-dl dn/);
    assert.equal(app.run('Rel.delta(120, 0)'), ''); app.run('Rel.comparar = false'); assert.equal(app.run('Rel.delta(120, 100)'), ''); app.run('Rel.comparar = true');
  });
  test('o que a tela pede ao servidor acompanha o período escolhido', () => {
    app.run("Rel.per = 'ano'; Rel.ano = '2026'"); assert.deepEqual(j('Rel.pedido()'), { periodo: 'ano', ref: '2026' });
    app.run("Rel.per = 'mes'; Store.mes = '2026-11'; Store.faixa = null"); assert.deepEqual(j('Rel.pedido()'), { periodo: 'mes', ref: '2026-11' });
    app.run("Rel.per = 'intervalo'; Store.faixa = { de: '2026-12-01', ate: '2026-12-10' }"); assert.deepEqual(j('Rel.pedido()'), { periodo: 'intervalo', de: '2026-12-01', ate: '2026-12-10' }); app.run("Store.faixa = null; Rel.per = 'ano'");
  });
  test('CSV do MEI usa ponto e vírgula e vírgula decimal (Excel em português)', () => {
    poe(mei()); app.run("Rel.tab = 'mei'"); const c = app.run('Rel.csv()');
    assert.match(c.split('\n')[0], /^Mês;Comércio sem NF;/); assert.match(c, /"Dezembro";5820;0;3100;1450;0;10370;71240/); app.run("Rel.tab = 'resultado'");
  });
  test('menu: Relatórios fica em Operação, logo após o Extrato, e fica na aba "Mais" do celular com Cadastros', () => {
    const ids = j('App.mods.map(m => m.id)'); assert.equal(ids.indexOf('relatorios'), ids.indexOf('extrato') + 1);
    assert.equal(app.run("App.secao(App.mods.find(m => m.id === 'relatorios')).t"), 'Operação'); assert.equal(app.run("App.secao(App.mods.find(m => m.id === 'contatos')).t"), 'Cadastros');
    assert.equal(app.run("App.mods.find(m => m.id === 'relatorios').group"), 'mais'); assert.equal(app.run("App.mods.find(m => m.id === 'contatos').group"), 'mais');
  });
});

describe('REG-065 — gráfico de Relatórios com eixo e valores', () => {
  const serie = [{ mes: '2026-01', entradas: 12400, saidas: 8000 }].concat(Array.from({ length: 11 }, (_, i) => ({ mes: '2026-' + String(i + 2).padStart(2, '0'), entradas: 0, saidas: 0 })));
  test('valores curtos e teto "redondo" do eixo', () => {
    assert.equal(app.run('Rel.curto(950)'), '950'); assert.equal(app.run('Rel.curto(12400)'), '12,4k'); assert.equal(app.run('Rel.curto(125000)'), '125k'); assert.equal(app.run('Rel.curto(8000)'), '8k'); assert.equal(app.run('Rel.curto(1200000)'), '1,2M');
    assert.equal(app.run('Rel.teto(12400)'), 20000); assert.equal(app.run('Rel.teto(4800)'), 5000); assert.equal(app.run('Rel.teto(0)'), 1);
  });
  test('o gráfico traz as marcas do eixo, o valor em cima de cada barra e a dica com o valor exato', () => {
    const s = app.run(`Rel.barras(${JSON.stringify(serie)}, '')`);
    assert.match(s, /class="ax">20k</); assert.match(s, /class="ax">10k</); assert.match(s, />0<\/text>/);
    assert.match(s, /class="vl">12,4k</); assert.match(s, /class="vl">8k</); assert.match(s, /<title>jan: entradas R\$\s?12\.400,00/);
    assert.equal((s.match(/class="vl"/g) || []).length, 2);   // meses sem movimento não ganham rótulo
  });
});
