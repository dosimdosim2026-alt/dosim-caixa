'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFullApp } = require('../helpers/front');
const app = loadFullApp();
const J = c => JSON.parse(app.eval(`JSON.stringify(${c})`));
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');

describe('Período personalizado — atalhos e validação', () => {
  test('atalhos calculados a partir de hoje', () => {
    const p = J(`periodoPresets('2026-12-01')`), por = id => p.find(x => x.id === id);
    assert.deepEqual([por('hoje').de, por('hoje').ate], ['2026-12-01', '2026-12-01']);
    assert.deepEqual([por('ontem').de, por('ontem').ate], ['2026-11-30', '2026-11-30']);
    assert.deepEqual([por('7d').de, por('7d').ate], ['2026-11-25', '2026-12-01']);
    assert.deepEqual([por('30d').de, por('30d').ate], ['2026-11-02', '2026-12-01']);
    assert.deepEqual([por('mes').de, por('mes').ate], ['2026-12-01', '2026-12-31']);
    assert.deepEqual([por('mespassado').de, por('mespassado').ate], ['2026-11-01', '2026-11-30']);
    assert.deepEqual([por('ano').de, por('ano').ate], ['2026-01-01', '2026-12-31']);
  });
  test('mês passado em janeiro volta para dezembro do ano anterior', () => {
    const p = J(`periodoPresets('2027-01-15')`).find(x => x.id === 'mespassado'); assert.deepEqual([p.de, p.ate], ['2026-12-01', '2026-12-31']);
  });
  test('validação: datas obrigatórias, ordem e limite de 1 ano', () => {
    assert.equal(app.eval(`faixaErro('2026-11-01', '2026-11-30')`), '');
    assert.match(app.eval(`faixaErro('', '2026-11-30')`), /datas/i); assert.match(app.eval(`faixaErro('2026-12-05', '2026-12-01')`), /depois/i);
    assert.match(app.eval(`faixaErro('2025-01-01', '2026-12-31')`), /1 ano/i);
  });
  test('rótulo legível (dia único ou intervalo com ano)', () => {
    assert.equal(app.eval(`faixaLabel({ de: '2026-11-01', ate: '2026-11-15' })`), '01/11/2026 – 15/11/2026'); assert.equal(app.eval(`faixaLabel({ de: '2026-11-05', ate: '2026-11-05' })`), '05/11/2026');
  });
});

describe('Período personalizado — telas', () => {
  const core = lê('js_core.html'), lanc = lê('js_lancamentos.html'), dash = lê('js_dashboard.html');
  test('Lançamentos consulta o intervalo (de/ate) quando há período ativo', () => { assert.match(lanc, /Store\.faixa \? \{ de: Store\.faixa\.de, ate: Store\.faixa\.ate \}/); });
  test('Painel pede periodo "intervalo" ao servidor e tem o botão Período', () => {
    assert.match(dash, /de: Store\.faixa \? Store\.faixa\.de/); assert.match(dash, /Periodo\.abrir/); assert.match(dash, /data-per/);
  });
  test('o período é compartilhado e limpar volta ao mês', () => { assert.match(core, /Store\.faixa = null/); assert.match(core, /const Periodo = \{/); });
  test('gráfico com muitos pontos não mostra valores sobre eles', () => assert.match(dash, /d\.serie\.length <= 8/));
});
