'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const HOJE = '2026-12-10';
const cli = (b, nome, extra = {}) => b.call('contatos.save', Object.assign({ nome, cliente: true, fornecedor: false, ativo: true }, extra));
const aberto = (b, over) => b.lanc(Object.assign({ status: 'pendente', vencimento: '2026-12-05', data: '2026-11-20' }, over));
const gerar = (b, alvo, extra = {}) => b.call('extrato.gerar', Object.assign({ alvo, hoje: HOJE }, extra));

describe('REG-057 — extrato por cliente: o que é dele e o que só cita o nome', () => {
  test('cliente cadastrado: lista só o em aberto dele, com total, vencido e dias de atraso', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo');
    aberto(b, { contato_id: ev.id, valor: 80, descricao: 'Bolo' });
    aberto(b, { contato_id: ev.id, valor: 20, descricao: 'Docinhos', vencimento: '2026-12-20' });
    b.lanc({ contato_id: ev.id, valor: 500, descricao: 'Já pago' });
    const x = gerar(b, { tipo: 'contato', id: ev.id });
    assert.equal(x.linhas.length, 2); assert.equal(x.totais.aberto, 100); assert.equal(x.totais.vencido, 80); assert.equal(x.totais.a_vencer, 20);
    assert.deepEqual(x.linhas.map(l => l.descricao), ['Bolo', 'Docinhos']);   // o que venceu primeiro vem primeiro
    assert.equal(x.linhas[0].atraso, 5); assert.equal(x.linhas[1].atraso, 0);
  });

  test('"amiga do Evaldo" de OUTRA pessoa NÃO entra na conta do Evaldo: vai para menções, fora dos totais', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo'); const ma = cli(b, 'Marina');
    aberto(b, { contato_id: ev.id, valor: 80, descricao: 'Bolo' });
    aberto(b, { contato_id: ma.id, valor: 150, descricao: 'Torta - amiga do Evaldo' });
    const x = gerar(b, { tipo: 'contato', id: ev.id });
    assert.equal(x.totais.aberto, 80); assert.equal(x.linhas.length, 1);
    assert.equal(x.mencoes.length, 1); assert.equal(x.mencoes[0].valor, 150); assert.equal(x.mencoes[0].de, 'Marina');
    assert.equal(x.totais_mencoes.aberto, 150);
  });

  test('cliente com sobrenome: "amiga do Evaldo" ainda aparece nas menções (citação pelo primeiro nome)', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo Souza'); const ma = cli(b, 'Marina');
    aberto(b, { contato_id: ev.id, valor: 80 }); aberto(b, { contato_id: ma.id, valor: 150, descricao: 'amiga do Evaldo' });
    const x = gerar(b, { tipo: 'contato', id: ev.id });
    assert.equal(x.totais.aberto, 80); assert.equal(x.mencoes.length, 1); assert.equal(x.mencoes[0].de, 'Marina');
  });

  test('o extrato da Marina não traz nada do Evaldo e tem a venda dela inteira', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo'); const ma = cli(b, 'Marina');
    aberto(b, { contato_id: ev.id, valor: 80 }); aberto(b, { contato_id: ma.id, valor: 150, descricao: 'amiga do Evaldo' });
    const x = gerar(b, { tipo: 'contato', id: ma.id });
    assert.equal(x.totais.aberto, 150); assert.equal(x.mencoes.length, 0);
  });

  test('nome digitado sem cadastro: o mesmo nome (sem acento e maiúscula) é do mesmo dono', () => {
    const b = loadBackend();
    aberto(b, { contato_nome: 'Jose da Silva', valor: 40 }); aberto(b, { contato_nome: 'JOSÉ DA SILVA', valor: 60 }); aberto(b, { contato_nome: 'José Souza', valor: 5 });
    const x = gerar(b, { tipo: 'avulso', nome: 'José da Silva' });
    assert.equal(x.totais.aberto, 100); assert.equal(x.linhas.length, 2);
  });

  test('cadastrar o cliente depois não perde as vendas antigas digitadas só com o nome', () => {
    const b = loadBackend(); aberto(b, { contato_nome: 'Ana Paula', valor: 30 });
    const ana = cli(b, 'Ana Paula'); aberto(b, { contato_id: ana.id, valor: 70 });
    assert.equal(gerar(b, { tipo: 'contato', id: ana.id }).totais.aberto, 100);
  });

  test('busca por texto: acha pela descrição e diz de quem é cada linha', () => {
    const b = loadBackend(); const ma = cli(b, 'Marina');
    aberto(b, { contato_id: ma.id, valor: 150, descricao: 'Torta - amiga do Evaldo' }); aberto(b, { contato_nome: 'Carla', valor: 10, descricao: 'bolo' });
    const x = gerar(b, { tipo: 'texto', q: 'evaldo' });
    assert.equal(x.linhas.length, 1); assert.equal(x.linhas[0].de, 'Marina'); assert.equal(x.mencoes.length, 0);
  });

  test('busca ignora acento e caixa, vale o começo da palavra e exige todas as palavras', () => {
    const b = loadBackend(); aberto(b, { contato_nome: 'Conceição Lima', valor: 10 }); aberto(b, { contato_nome: 'Conceição Rocha', valor: 20 });
    assert.equal(gerar(b, { tipo: 'texto', q: 'CONCEICAO' }).linhas.length, 2);
    assert.equal(gerar(b, { tipo: 'texto', q: 'conce lim' }).linhas.length, 1);
    assert.equal(gerar(b, { tipo: 'texto', q: 'aldo' }).linhas.length, 0);   // meio de palavra não vale
    assert.throws(() => gerar(b, { tipo: 'texto', q: ' a ' }), /pelo menos uma palavra/);
  });

  test('venda com vários produtos e taxa de entrega vira UMA conta com o total', () => {
    const b = loadBackend(); const ma = cli(b, 'Marina');
    b.call('lancamentos.save_pedido', { tipo: 'entrada', status: 'pendente', vencimento: '2026-12-05', data: '2026-11-20', forma: 'pix', contato_id: ma.id, categoria_id: b.cat('Vendas').id,
      itens: [{ descricao: 'Bolo', quantidade: 1, valor_unit: 80 }, { descricao: 'Brigadeiro', quantidade: 10, valor_unit: 3 }], entrega_valor: 12 });
    const x = gerar(b, { tipo: 'contato', id: ma.id });
    assert.equal(x.linhas.length, 1); assert.equal(x.linhas[0].itens.length, 2); assert.equal(x.linhas[0].taxa, 12); assert.equal(x.linhas[0].valor, 122);
    assert.equal(x.totais.aberto, 122);
  });

  test('incluir já pagos mostra o histórico, mas o pago não entra no "em aberto"', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo');
    aberto(b, { contato_id: ev.id, valor: 80 }); b.lanc({ contato_id: ev.id, valor: 500, data: '2026-11-01' });
    const so = gerar(b, { tipo: 'contato', id: ev.id }); const com = gerar(b, { tipo: 'contato', id: ev.id }, { incluir_pagos: true });
    assert.equal(so.linhas.length, 1); assert.equal(com.linhas.length, 2);
    assert.equal(com.totais.aberto, 80); assert.equal(com.totais.pago, 500); assert.equal(com.linhas[0].status, 'pendente');
  });

  test('a pagar: com direcao "saida" o extrato é do fornecedor', () => {
    const b = loadBackend(); const f = b.call('contatos.save', { nome: 'Distribuidora', cliente: false, fornecedor: true, ativo: true });
    aberto(b, { tipo: 'saida', contato_id: f.id, valor: 300 }); aberto(b, { contato_nome: 'Distribuidora', valor: 999 });   // entrada com o mesmo nome: não conta
    assert.equal(gerar(b, { tipo: 'contato', id: f.id }, { direcao: 'saida' }).totais.aberto, 300);
  });

  test('opções do seletor: cadastrados e avulsos com o que devem; quem deve mais primeiro; só do papel certo', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo'); cli(b, 'Zélia'); b.call('contatos.save', { nome: 'Fornecedor X', cliente: false, fornecedor: true, ativo: true });
    aberto(b, { contato_id: ev.id, valor: 80 }); aberto(b, { contato_nome: 'Carla', valor: 200 }); aberto(b, { contato_nome: 'Evaldo', valor: 5 });
    const o = b.call('extrato.opcoes', {});
    assert.deepEqual(o.contatos.map(c => c.nome), ['Evaldo', 'Zélia']); assert.equal(o.contatos[0].em_aberto, 85);   // 80 do cadastro + 5 digitado só com o nome
    assert.deepEqual(o.avulsos.map(a => a.nome), ['Carla']);
  });

  test('alvo inválido ou contato que não existe dá erro claro', () => {
    const b = loadBackend();
    assert.throws(() => b.call('extrato.gerar', { alvo: {} }), /Escolha um cliente/);
    assert.throws(() => b.call('extrato.gerar', { alvo: { tipo: 'contato', id: 'nao-existe' } }), /não encontrado/);
  });
});

describe('REG-059 — Extrato: visão geral, período e baixa em lote', () => {
  const visao = (b, extra = {}) => b.call('extrato.visao', Object.assign({ hoje: HOJE }, extra));

  test('visão: totais, idade da dívida e devedores (cadastrado e avulso com o mesmo nome somam juntos)', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo'); const ma = cli(b, 'Marina');
    aberto(b, { contato_id: ev.id, valor: 80, vencimento: '2026-12-05' });             // 5 dias
    aberto(b, { contato_nome: 'evaldo', valor: 20, vencimento: '2026-10-01' });        // +30 dias, digitado só com o nome
    aberto(b, { contato_id: ma.id, valor: 50, vencimento: '2026-12-20' });             // a vencer
    aberto(b, { contato_nome: 'Carla', valor: 10, vencimento: '2026-12-09' });         // avulsa, 1 dia
    b.lanc({ contato_id: ma.id, valor: 300, data: '2026-12-02', data_pagamento: '2026-12-02' });
    const v = visao(b);
    assert.equal(v.totais.aberto, 160); assert.equal(v.totais.vencido, 110); assert.equal(v.totais.a_vencer, 50);
    assert.deepEqual(v.aging, { a_vencer: 50, d1_7: 90, d8_30: 0, d30p: 20 });
    assert.deepEqual(v.devedores.map(g => g.nome), ['Evaldo', 'Marina', 'Carla']);
    assert.equal(v.devedores[0].aberto, 100); assert.equal(v.devedores[0].qtd, 2); assert.equal(v.devedores[0].tipo, 'contato');
    assert.equal(v.devedores[2].tipo, 'avulso'); assert.equal(v.mais_antigo, 70); assert.equal(v.qtd_vencidos, 2);
    assert.deepEqual(v.proximo, { data: '2026-12-20', nome: 'Marina' });
    assert.equal(v.totais.recebido, 300);
  });

  test('período: em aberto vale pelo vencimento e o recebido pela data do pagamento', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo');
    aberto(b, { contato_id: ev.id, valor: 80, vencimento: '2026-12-05' }); aberto(b, { contato_id: ev.id, valor: 40, vencimento: '2026-11-05' });
    b.lanc({ contato_id: ev.id, valor: 25, data: '2026-11-01', data_pagamento: '2026-12-03' });
    const v = visao(b, { de: '2026-12-01', ate: '2026-12-31' });
    assert.equal(v.totais.aberto, 80); assert.equal(v.totais.recebido, 25);
    const x = gerar(b, { tipo: 'contato', id: ev.id }, { incluir_pagos: true, de: '2026-12-01', ate: '2026-12-31' });
    assert.equal(x.linhas.length, 2); assert.deepEqual(x.contagens, { em_aberto: 1, vencidas: 1, a_vencer: 0, pagas: 1 });
  });

  test('a pagar: a visão usa só fornecedores e saídas', () => {
    const b = loadBackend(); const f = b.call('contatos.save', { nome: 'Distribuidora', cliente: false, fornecedor: true, ativo: true });
    aberto(b, { tipo: 'saida', contato_id: f.id, valor: 300 }); aberto(b, { contato_nome: 'Carla', valor: 9 });
    const v = visao(b, { direcao: 'saida' }); assert.equal(v.totais.aberto, 300); assert.equal(v.devedores.length, 1);
  });

  test('receber em lote: baixa só as escolhidas, com a data; recusa conta que já está paga', () => {
    const b = loadBackend(); const ev = cli(b, 'Evaldo');
    const a = aberto(b, { contato_id: ev.id, valor: 80 }), c = aberto(b, { contato_id: ev.id, valor: 20 });
    assert.equal(b.call('extrato.receber', { ids: [a.id], data_pagamento: '2026-12-09', hoje: HOJE }).baixados, 1);
    const x = gerar(b, { tipo: 'contato', id: ev.id }, { incluir_pagos: true });
    assert.equal(x.totais.aberto, 20); assert.equal(x.totais.pago, 80);
    assert.equal(x.linhas.find(l => l.status === 'pago').data_pagamento, '2026-12-09');
    assert.throws(() => b.call('extrato.receber', { ids: [a.id] }), /não está mais em aberto/);
    assert.throws(() => b.call('extrato.receber', { ids: [] }), /ao menos uma/);
    assert.equal(c.status, 'pendente');
  });

  test('receber uma venda com taxa e vários produtos baixa tudo junto', () => {
    const b = loadBackend(); const ma = cli(b, 'Marina');
    b.call('lancamentos.save_pedido', { tipo: 'entrada', status: 'pendente', vencimento: '2026-12-05', data: '2026-11-20', forma: 'pix', contato_id: ma.id, categoria_id: b.cat('Vendas').id,
      itens: [{ descricao: 'Bolo', quantidade: 1, valor_unit: 80 }, { descricao: 'Brigadeiro', quantidade: 10, valor_unit: 3 }], entrega_valor: 12 });
    const l = gerar(b, { tipo: 'contato', id: ma.id }).linhas[0];
    b.call('extrato.receber', { ids: l.ids, hoje: HOJE });
    assert.equal(visao(b).totais.aberto, 0); assert.equal(visao(b).totais.recebido, 122);
  });
});

describe('REG-059 — lançamentos sem nome', () => {
  test('sem cliente informado aparece como "Sem nome" e tem extrato próprio', () => {
    const b = loadBackend(); aberto(b, { valor: 70 }); aberto(b, { contato_nome: 'Carla', valor: 5 });
    const v = b.call('extrato.visao', { hoje: HOJE }); const g = v.devedores.find(d => d.sem_nome);
    assert.equal(g.nome, 'Sem nome'); assert.equal(g.aberto, 70);
    const x = b.call('extrato.gerar', { alvo: { tipo: 'avulso', sem_nome: true }, hoje: HOJE }); assert.equal(x.totais.aberto, 70); assert.equal(x.mencoes.length, 0);
  });
});
