'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadFullApp } = require('../helpers/front');

const app = loadFullApp();
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
app.eval(`Store.categorias = [{ id: 'c1', nome: 'Vendas', cor: '#111', tipo: 'entrada', ativo: true }, { id: 'c2', nome: 'Taxa de entrega', cor: '#f90', tipo: 'entrada', ativo: true }]`);
const rows = [
  { id: 'a', tipo: 'entrada', descricao: 'Bolo de cenoura', contato_nome: 'Maria Souza', categoria_id: 'c1', forma: 'pix', status: 'pago', valor: 80, taxa: 10 },
  { id: 'b', tipo: 'entrada', descricao: 'Pão de mel', contato_nome: 'João', categoria_id: 'c1', forma: 'dinheiro', status: 'pago', valor: 30, taxa: 0 },
  { id: 'c', tipo: 'entrada', descricao: 'Taxa de entrega · Torta', categoria_id: 'c2', venda_id: 'x', status: 'pago', valor: 8, taxa: 0 }
];
const filtra = (q, ent) => JSON.parse(app.eval(`JSON.stringify(lancFiltra(${JSON.stringify(rows)}, ${JSON.stringify(q)}, ${ent}).map(r => r.id))`));

describe('Lançamentos — nomes dos botões de situação (por tipo)', () => {
  const rot = t => app.eval(`rotSituacao(${JSON.stringify(t)})`);
  test('entrada: Recebido / A receber', () => { const r = rot('entrada'); assert.equal(r.pago, 'Recebido'); assert.equal(r.aberto, 'A receber'); assert.equal(r.chipPago, 'Recebidas'); });
  test('saída: Pago / A pagar', () => { const r = rot('saida'); assert.equal(r.pago, 'Pago'); assert.equal(r.aberto, 'A pagar'); assert.equal(r.chipPago, 'Pagas'); });
  test('tipo "Tudo": termos neutros (Em aberto / Concluídas)', () => { const r = rot(''); assert.equal(r.aberto, 'Em aberto'); assert.equal(r.chipPago, 'Concluídas'); });
});

describe('Lançamentos — busca e filtro de entregas', () => {
  test('sem busca e sem filtro: tudo', () => assert.deepEqual(filtra('', false), ['a', 'b', 'c']));
  test('busca por cliente, item ou categoria, sem acento nem caixa', () => {
    assert.deepEqual(filtra('maria', false), ['a']); assert.deepEqual(filtra('PAO', false), ['b']); assert.deepEqual(filtra('vendas', false), ['a', 'b']);
  });
  test('"Entregas" mostra as vendas com taxa (e a taxa solta)', () => assert.deepEqual(filtra('', true), ['a', 'c']));
  test('buscar "taxa" acha a venda que tem taxa dentro do card', () => assert.deepEqual(filtra('taxa', false), ['a', 'c']));
  test('busca e filtro se combinam', () => assert.deepEqual(filtra('cenoura', true), ['a']));
});

describe('Lançamentos — card com a taxa dentro e formulário de edição', () => {
  const src = lê('js_lancamentos.html'), dash = lê('js_dashboard.html');
  test('o card mostra a entrega dentro da venda e o total (venda + taxa)', () => {
    assert.match(src, /class="entrega"/); assert.match(src, /l\.taxa/); assert.match(src, /Number\(l\.valor\) \+ Number\(l\.taxa/);
  });
  test('o formulário mostra a taxa ao editar a venda (não em parcela nem na linha da taxa)', () => {
    assert.match(src, /!ehParcela && !s\.venda_id/); assert.match(src, /s\.taxa > 0/); assert.match(src, /entrega_valor: el\('f-entrega'\)/);
  });
  test('Painel: a conta a receber mostra a entrega dentro e o total', () => { assert.match(dash, /i\.taxa/); assert.match(dash, /Number\(i\.valor\) \+ Number\(i\.taxa/); });
  test('há campo de busca e botão "Entregas" na tela', () => { assert.match(src, /idBusca: 'l-busca'/); assert.match(src, /data-entregas/); });
  test('os botões do formulário usam os nomes por tipo (Recebido/A receber, Pago/A pagar)', () => { assert.match(src, /rotSituacao\(s\.tipo\)/); assert.ok(!/>Realizado<\/button>/.test(src)); });
});

describe('Lançamentos — total filtrado e subtotal por dia', () => {
  const J = expr => JSON.parse(app.eval(`JSON.stringify(${expr})`));
  const lista = [
    { id: '1', tipo: 'entrada', valor: 80, taxa: 10, status: 'pago', data: '2026-11-27', data_pagamento: '2026-11-27' },
    { id: '2', tipo: 'entrada', valor: 45.1, taxa: 0, status: 'pago', data: '2026-11-27', data_pagamento: '2026-11-27' },
    { id: '3', tipo: 'saida', valor: 180.2, taxa: 0, status: 'pago', data: '2026-11-25', data_pagamento: '2026-11-26' },
    { id: '4', tipo: 'entrada', valor: 150, taxa: 15, status: 'pendente', data: '2026-11-20', vencimento: '2026-11-30' }
  ];
  test('totais: entradas incluem a taxa de entrega; saldo = entradas − saídas, sem erro de centavos', () => {
    const t = J(`lancTotais(${JSON.stringify(lista)})`);
    assert.equal(t.entradas, 300.1); assert.equal(t.saidas, 180.2); assert.equal(t.saldo, 119.9); assert.equal(t.n, 4);
  });
  test('lista vazia: tudo zero', () => assert.deepEqual(J('lancTotais([])'), { entradas: 0, saidas: 0, saldo: 0, n: 0 }));
  test('grupos pelo dia da venda (não pelo vencimento nem pelo pagamento), na ordem recebida, com subtotal', () => {
    const g = J(`lancGrupos(${JSON.stringify(lista)})`);
    assert.deepEqual(g.map(x => x.data), ['2026-11-27', '2026-11-25', '2026-11-20']);
    assert.equal(g[0].totais.saldo, 135.1); assert.equal(g[1].totais.saldo, -180.2); assert.equal(g[2].itens.length, 1);
  });
  test('a tela mostra o "Total filtrado" e o cabeçalho de cada dia', () => {
    const src = lê('js_lancamentos.html'); assert.match(src, /Total filtrado/); assert.match(src, /class="dia"/); assert.match(src, /lancTotais\(rows\)/); assert.match(src, /lancGrupos\(rows\)/);
  });
});

describe('Filtro Entregas: só o valor da taxa', () => {
  const J = c => JSON.parse(app.eval(`JSON.stringify(${c})`));
  const lin = [
    { id: 'a', tipo: 'entrada', valor: 100, taxa: 8.5, data: '2026-11-10', status: 'pago', descricao: 'Bolo' },
    { id: 'b', tipo: 'entrada', valor: 50, taxa: 0, data: '2026-11-10', status: 'pago', descricao: 'Pão' },
    { id: 't', tipo: 'entrada', valor: 6, taxa: 0, venda_id: 'zz', data: '2026-11-11', status: 'pago', descricao: 'Taxa de entrega' },
  ];
  test('venda com taxa vira linha com o valor da entrega; sem taxa sai; taxa órfã permanece', () => {
    const r = J(`lancSoEntregas(${JSON.stringify(lin)})`);
    assert.deepEqual(r.map(x => x.id), ['a', 't']); assert.equal(r[0].valor, 8.5); assert.equal(r[0].taxa, 0); assert.equal(r[1].valor, 6);
  });
  test('totais refletem só as entregas e a lista original não é alterada', () => {
    const r = J(`lancTotais(lancSoEntregas(${JSON.stringify(lin)}))`); assert.equal(r.entradas, 14.5);
    assert.equal(J(`(() => { const x = ${JSON.stringify(lin)}; lancSoEntregas(x); return x[0].valor; })()`), 100);
  });
  test('a tela usa o helper só no filtro e abre o lançamento original', () => {
    const src = lê('js_lancamentos.html');
    assert.match(src, /Lanc\.soEntregas \? lancSoEntregas\(rows\)/); assert.match(src, /Lanc\.abrir\(rows\.find/);
  });
});
