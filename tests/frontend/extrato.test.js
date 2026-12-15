'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFullApp } = require('../helpers/front');

const app = loadFullApp();
const j = c => JSON.parse(app.run(`JSON.stringify(${c})`));
const linha = (o = {}) => Object.assign({ ids: ['x'], data: '2026-11-20', vencimento: '2026-12-05', vence: '2026-12-05', status: 'pendente', data_pagamento: '', descricao: 'Bolo', itens: [], taxa: 0, valor: 80, atraso: 5, parcela: '', parcelas: '', de: 'Evaldo' }, o);
const prepara = (res, inc = []) => app.run(`Extrato.res = ${JSON.stringify(res)}; Extrato.inc = new Set(${JSON.stringify(inc)}); Store.config = { empresa: 'Doces da Ana' };`);
const base = { alvo: { tipo: 'contato', nome: 'Evaldo', telefone: '(11) 98888-7777' }, direcao: 'entrada', hoje: '2026-12-10',
  linhas: [linha()], totais: { aberto: 80, vencido: 80, a_vencer: 0, pago: 0, qtd_aberto: 1 },
  mencoes: [linha({ descricao: 'Torta - amiga do Evaldo', valor: 150, de: 'Marina' })], totais_mencoes: { aberto: 150, vencido: 150, a_vencer: 0, pago: 0, qtd_aberto: 1 } };

describe('REG-058 — tela Extrato: busca, menções e texto para enviar', () => {
  test('a busca acha pelo começo de cada palavra, sem acento nem caixa', () => {
    app.run("Extrato.q = 'EVA'"); assert.equal(app.run("Extrato.casa('Evaldo Souza')"), true);
    app.run("Extrato.q = 'souza evaldo'"); assert.equal(app.run("Extrato.casa('Evaldo Souza')"), true);
    app.run("Extrato.q = 'aldo'"); assert.equal(app.run("Extrato.casa('Evaldo Souza')"), false);
    app.run("Extrato.q = 'conceicao'"); assert.equal(app.run("Extrato.casa('Conceição')"), true);
    app.run("Extrato.q = ''"); assert.equal(app.run("Extrato.casa('Qualquer')"), true);
  });
  test('menção desmarcada fica fora do total; marcada entra', () => {
    prepara(base); assert.equal(j('Extrato.totais()').aberto, 80);
    prepara(base, [0]); const t = j('Extrato.totais()'); assert.equal(t.aberto, 230); assert.equal(t.vencido, 230); assert.equal(t.qtd_aberto, 2);
  });
  test('o texto do WhatsApp lista só o em aberto, o total e o vencido; sem a menção desmarcada', () => {
    prepara(base); const t = app.run('Extrato.texto()');
    assert.match(t, /\*Extrato de contas em aberto\*/); assert.match(t, /Cliente: Evaldo/); assert.match(t, /Bolo/); assert.match(t, /Total em aberto: R\$\s?80,00/);
    assert.match(t, /Vencido: R\$\s?80,00/); assert.match(t, /venceu há 5 dias/); assert.match(t, /Doces da Ana$/); assert.ok(!/Torta/.test(t));
  });
  test('menção marcada entra no texto', () => { prepara(base, [0]); assert.match(app.run('Extrato.texto()'), /Torta - amiga do Evaldo/); });
  test('já pago não entra no texto de cobrança', () => {
    prepara(Object.assign({}, base, { linhas: [linha(), linha({ descricao: 'Antigo', status: 'pago', data_pagamento: '2026-11-30' })] })); assert.ok(!/Antigo/.test(app.run('Extrato.texto()')));
  });
  test('fornecedor: o texto vira "Contas a pagar"', () => { prepara(Object.assign({}, base, { direcao: 'saida' })); assert.match(app.run('Extrato.texto()'), /\*Contas a pagar\*[\s\S]*Fornecedor: Evaldo/); });
  test('texto do vencimento: atraso, hoje, a vencer e pago', () => {
    prepara(base);
    assert.equal(j("Extrato.vencTxt({ status: 'pendente', atraso: 1, vence: '2026-12-09' })").t, 'Venceu ontem');
    assert.equal(j("Extrato.vencTxt({ status: 'pendente', atraso: 5, vence: '2026-12-05' })").t, 'Há 5 dias');
    assert.equal(j("Extrato.vencTxt({ status: 'pendente', atraso: 0, vence: '2026-12-10' })").t, 'Vence hoje');
    assert.equal(j("Extrato.vencTxt({ status: 'pendente', atraso: 0, vence: '2026-12-20' })").t, 'Vence 20/12');
    assert.equal(j("Extrato.vencTxt({ status: 'pago', data_pagamento: '2026-11-30' })").t, 'Pago 30/11');
  });
  test('telefone para o WhatsApp: só números, com o 55 do Brasil', () => {
    assert.equal(app.run("Extrato.fone('(11) 98888-7777')"), '5511988887777'); assert.equal(app.run("Extrato.fone('+55 11 98888-7777')"), '5511988887777'); assert.equal(app.run("Extrato.fone('')"), '');
  });
  test('a tela mostra o aviso de menção (não somada) e o detalhe só tem as contas do cliente', () => {
    prepara(Object.assign({}, base, { contagens: {} })); app.run("Extrato.alvo = { tipo: 'contato', id: 'x' }; Extrato.st = 'aberto'; Extrato.sel = new Set(); Extrato.dir = 'entrada'");
    const d = app.run('Extrato.detalheHtml()');
    assert.match(d, /1 lançamento de outra pessoa cita “Evaldo” e não está somado/); assert.match(d, /data-rev/); assert.ok(!/Torta/.test(d)); assert.match(d, /Bolo/);
    prepara(base, [0]); app.run("Extrato.alvo = { tipo: 'contato', id: 'x' }"); assert.match(app.run('Extrato.detalheHtml()'), /Torta/);   // incluída: passa a aparecer
  });
  test('filtros de status contam e separam em aberto, vencidas, a vencer e pagas', () => {
    prepara(Object.assign({}, base, { linhas: [linha(), linha({ ids: ['y'], descricao: 'Docinho', atraso: 0, vence: '2026-12-20', valor: 20 }), linha({ ids: ['z'], descricao: 'Antigo', status: 'pago', data_pagamento: '2026-11-30' })], mencoes: [] }));
    assert.deepEqual(j('Extrato.contagens()'), { aberto: 2, vencidas: 1, a_vencer: 1, pagas: 1 });
    app.run("Extrato.st = 'vencidas'"); assert.deepEqual(j('Extrato.filtradas().map(l => l.descricao)'), ['Bolo']);
    app.run("Extrato.st = 'pagas'"); assert.deepEqual(j('Extrato.filtradas().map(l => l.descricao)'), ['Antigo']);
    app.run("Extrato.st = 'aberto'; Extrato.ord = 'valor'"); assert.deepEqual(j('Extrato.filtradas().map(l => l.descricao)'), ['Bolo', 'Docinho']); app.run("Extrato.ord = 'venc'; Extrato.st = 'aberto'");
  });
  test('"Cobrar só a selecionada": o texto leva só as contas escolhidas e o total delas', () => {
    prepara(Object.assign({}, base, { linhas: [linha(), linha({ ids: ['y'], descricao: 'Docinho', atraso: 0, vence: '2026-12-20', valor: 20 })], mencoes: [] }));
    app.run("Extrato.sel = new Set(['y'])"); const t = app.run('Extrato.texto(true)');
    assert.match(t, /Docinho/); assert.ok(!/Bolo/.test(t)); assert.match(t, /Total selecionado: R\$\s?20,00/); app.run('Extrato.sel = new Set()');
  });
  test('o subtítulo do cabeçalho muda com A receber / A pagar', () => {
    app.run("Extrato.vis = { qtd_devedores: 3 }; Extrato.dir = 'entrada'"); assert.equal(app.run('Extrato.sub()'), 'Quanto seus clientes ainda devem a você · 3 com saldo em aberto');
    app.run("Extrato.dir = 'saida'"); assert.match(app.run('Extrato.sub()'), /^O que você deve aos fornecedores · 3/); app.run("Extrato.dir = 'entrada'");
  });
  test('o nome vem escapado (nome com HTML não vira marcação)', () => {
    app.run("Extrato.vis = { devedores: [{ tipo: 'avulso', nome: '<b>x</b>', aberto: 5, vencido: 0, qtd: 1, atraso_max: 0 }], qtd_devedores: 1 }; Extrato.q = ''");
    assert.ok(!/<b>x<\/b>/.test(app.run('Extrato.listaHtml()')));
  });
  test('o período do Extrato: "Tudo" não manda datas; "Mês" manda o mês inteiro', () => {
    app.run("Extrato.per = 'tudo'"); assert.deepEqual(j('Extrato.faixa()'), {});
    app.run("Extrato.per = 'mes'; Store.mes = '2026-02'; Store.faixa = null"); assert.deepEqual(j('Extrato.faixa()'), { de: '2026-02-01', ate: '2026-02-28' });
    app.run("Extrato.per = 'intervalo'; Store.faixa = { de: '2026-12-01', ate: '2026-12-10' }"); assert.deepEqual(j('Extrato.faixa()'), { de: '2026-12-01', ate: '2026-12-10' }); app.run("Store.faixa = null; Extrato.per = 'mes'");
  });
  test('no menu: Extrato fica em Operação, logo depois de Lançamentos', () => {
    const ids = j('App.mods.map(m => m.id)'); assert.ok(ids.indexOf('extrato') === ids.indexOf('lancamentos') + 1);
  });
  test('Contatos: cliente cadastrado tem o botão "Ver extrato"', () => {
    const fs = require('fs'), path = require('path'); assert.match(fs.readFileSync(path.join(__dirname, '../../apps-script/js_contatos.html'), 'utf8'), /data-extrato>Ver extrato/);
  });
  test('Ajustes: o subtítulo da barra lateral é editável e tem o nome certo', () => {
    const fs = require('fs'), path = require('path'); const c = fs.readFileSync(path.join(__dirname, '../../apps-script/js_config.html'), 'utf8');
    assert.match(c, /Subtítulo \(abaixo do nome, na barra lateral e na abertura\)<input id="s-slg"/); assert.match(c, /'s-slg': 'slogan'/);
  });
  test('REG-059 CSS do Extrato foi substituído (sem restos da v1) e tem celular em duas telas', () => {
    const fs = require('fs'), path = require('path'); const css = fs.readFileSync(path.join(__dirname, '../../apps-script/css.html'), 'utf8');
    ['.cb-in', '.cb-list', '.x-sum', '.x-wrap', '.x-tot'].forEach(k => assert.ok(css.indexOf(k) < 0, 'sobrou ' + k));
    assert.match(css, /\.x-root\.mdet \.x-lc/); assert.match(css, /\.x-ms\{display:grid;grid-template-columns:340px 1fr/); assert.match(css, /\.x-bar\{position:sticky/);
  });
});
