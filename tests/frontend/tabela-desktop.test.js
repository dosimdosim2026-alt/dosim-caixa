'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFullApp } = require('../helpers/front');
const app = loadFullApp();
const J = c => JSON.parse(app.eval(`JSON.stringify(${c})`));
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), lanc = lê('js_lancamentos.html');
const desk = css.slice(css.indexOf('/*desktop-lancamentos*/'), css.indexOf('@media(max-width:899px){/*layout-celular*/'));

const rows = [
  { id: '1', tipo: 'entrada', valor: 10, categoria_id: 'A', forma: 'pix', descricao: 'x', status: 'pago' },
  { id: '2', tipo: 'entrada', valor: 20, categoria_id: 'B', forma: 'dinheiro', descricao: 'y', status: 'pago' },
  { id: '3', tipo: 'saida', valor: 5, categoria_id: 'A', forma: '', descricao: 'z', status: 'pendente' },
];
describe('REG-040 — filtros no cabeçalho da tabela (Categoria e Forma)', () => {
  const f = col => J(`lancFiltra(${JSON.stringify(rows)}, '', false, ${JSON.stringify(col)})`).map(r => r.id);
  test('sem filtro de coluna devolve tudo', () => { assert.deepEqual(f(null), ['1', '2', '3']); assert.deepEqual(f({ cats: [], formas: [] }), ['1', '2', '3']); });
  test('categorias marcadas (várias) — OU entre elas', () => { assert.deepEqual(f({ cats: ['A'] }), ['1', '3']); assert.deepEqual(f({ cats: ['A', 'B'] }), ['1', '2', '3']); });
  test('formas marcadas; "sem forma" é a chave vazia', () => { assert.deepEqual(f({ formas: ['pix'] }), ['1']); assert.deepEqual(f({ formas: [''] }), ['3']); });
  test('categoria E forma combinam (E entre colunas)', () => assert.deepEqual(f({ cats: ['A'], formas: ['pix'] }), ['1']));
  test('continua respeitando a busca e o filtro de entregas', () => assert.deepEqual(J(`lancFiltra(${JSON.stringify(rows)}, 'y', false, {cats:['B']})`).map(r => r.id), ['2']));
  test('estado guardado em Lanc.fCats / Lanc.fFormas', () => { assert.match(lanc, /fCats: \[\]/); assert.match(lanc, /fFormas: \[\]/); });
});

describe('REG-041 — cabeçalho fixo, linha branca corrigida e total filtrado', () => {
  test('cabeçalho da tabela fica fixo na rolagem vertical', () => assert.match(desk, /\.thead\{[^}]*position:sticky;top:0/));
  test('a faixa branca abaixo da data some (margem do celular não vaza para o desktop)', () => assert.match(desk, /\.list\.lanc \.dia\+\.item\{margin-top:0/));
  test('cabeçalho tem botões de filtro (Categoria, Forma, Situação) e não tem mais a coluna Cliente/Fornecedor', () => {
    for (const c of ['cat', 'forma', 'sit']) assert.match(lanc, new RegExp(`data-col="${c}"`));
    assert.ok(!/Cliente \/ Fornecedor/.test(lanc));
  });
  test('filtro abre um painel interno (nada de janela do navegador) com Limpar e fecha ao clicar fora', () => {
    assert.match(lanc, /class="fpop"/); assert.match(lanc, /data-fpop-limpar/); assert.match(lanc, /Escape/); assert.match(desk, /\.fpop\{/);
  });
  test('filtros ativos aparecem como chips removíveis acima da tabela, com "Limpar filtros"', () => { assert.match(lanc, /class="fbar"/); assert.match(lanc, /Limpar filtros/); });
  test('barra de total fixa no rodapé da tabela, "Total filtrado" quando há filtro', () => {
    assert.match(desk, /\.tfoot\{[^}]*position:sticky;bottom:0/); assert.match(lanc, /Total filtrado/); assert.match(lanc, /Total do período/);
  });
  test('o cliente não tem coluna: aparece embaixo do nome (linha de apoio), e a linha de apoio mostra produtos', () => { assert.match(lanc, /class="dsub"/); assert.match(lanc, /class="vn"/); });
  test('situação em desktop = etiqueta + linha de apoio', () => assert.match(lanc, /class="stp \$\{t\.cls\}"/));
  test('no celular nada disso aparece', () => { assert.match(css, /\.dsub,\.vn,\.fbar,\.tfoot\{display:none\}/); });
});

describe('REG-042 — Situação também gera a pílula de filtro ativo', () => {
  test('pílula de situação (removível) aparece junto com as de categoria e forma', () => { assert.match(lanc, /data-rm="sit"/); assert.match(lanc, /Situação: /); });
  test('as pílulas dizem a coluna (Categoria: …, Forma: …)', () => { assert.match(lanc, /Categoria: \$\{esc\(catOf\(k\)\.nome\)\}/); assert.match(lanc, /Forma: \$\{esc\(nomeForma\(k\)\)\}/); });
  test('remover a pílula de situação desliga o filtro; "Limpar filtros" limpa tudo, inclusive a situação', () => {
    assert.match(lanc, /rm\.dataset\.rm === 'sit'[^}]*Lanc\.situacao = ''/); assert.match(lanc, /data-fbar-limpar[\s\S]{0,200}Lanc\.situacao = ''/);
  });
});
