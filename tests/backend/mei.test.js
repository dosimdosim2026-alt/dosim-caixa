'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

const base = b => ({ tipo: 'entrada', status: 'pago', valor: 100, data: '2026-12-01', categoria_id: b.cat('Vendas').id, forma: 'pix', descricao: 'Bolo' });

describe('REG-060 — controle MEI: natureza, nota fiscal e limite', () => {
  test('com o controle desligado, entrada salva sem natureza/nota (comportamento de sempre)', () => {
    const b = loadBackend(); const r = b.call('lancamentos.save', base(b));
    assert.equal(r.natureza, ''); assert.equal(r.nf, '');
  });
  test('com o controle ligado, a entrada EXIGE o tipo (produto/serviço) quando a categoria não o tem; nota sem informar vira "não"', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    assert.throws(() => b.call('lancamentos.save', base(b)), /comércio \(produto\) ou de serviço/);
    assert.equal(b.call('lancamentos.save', Object.assign(base(b), { natureza: 'produto' })).nf, 'nao');
    const r = b.call('lancamentos.save', Object.assign(base(b), { natureza: 'servico', nf: 'sim', nf_numero: ' 1234 ' }));
    assert.equal(r.natureza, 'servico'); assert.equal(r.nf, 'sim'); assert.equal(r.nf_numero, '1234');
  });
  test('número da nota preenchido = houve nota; sem número e "não" fica sem nota; natureza inválida não passa', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    const r = b.call('lancamentos.save', Object.assign(base(b), { natureza: 'produto', nf: 'nao', nf_numero: '99' })); assert.equal(r.nf, 'sim'); assert.equal(r.nf_numero, '99');
    const q = b.call('lancamentos.save', Object.assign(base(b), { natureza: 'produto', nf: 'nao' })); assert.equal(q.nf, 'nao'); assert.equal(q.nf_numero, '');
    assert.throws(() => b.call('lancamentos.save', Object.assign(base(b), { natureza: 'xxx', nf: 'sim' })), /comércio/);
  });
  test('saída: natureza, nota e número são opcionais (mesmo com MEI ligado) e o número fica guardado', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    const cat = b.cat('Compras', 'saida');
    const a = b.call('lancamentos.save', { tipo: 'saida', status: 'pago', valor: 50, data: '2026-12-02', categoria_id: cat.id, forma: 'pix' });
    assert.equal(a.natureza, ''); assert.equal(a.nf_numero, '');
    const c = b.call('lancamentos.save', { tipo: 'saida', status: 'pago', valor: 50, data: '2026-12-02', categoria_id: cat.id, forma: 'pix', natureza: 'produto', nf_numero: 'NF-77' });
    assert.equal(c.natureza, 'produto'); assert.equal(c.nf_numero, 'NF-77'); assert.equal(c.nf, '');
  });
  test('venda com vários produtos e taxa de entrega leva natureza/nota para todas as linhas', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    b.call('lancamentos.save_pedido', Object.assign(base(b), { descricao: undefined, natureza: 'produto', nf: 'sim', nf_numero: '10', entrega_valor: 5,
      itens: [{ descricao: 'Bolo', quantidade: 1, valor_unit: 80 }, { descricao: 'Doce', quantidade: 2, valor_unit: 5 }] }));
    const rows = b.call('lancamentos.list', {}); assert.ok(rows.length >= 2);
    rows.forEach(r => { assert.equal(r.natureza, 'produto'); assert.equal(r.nf, 'sim'); assert.equal(r.nf_numero, '10'); });
  });
  test('ajustes: mei_ativo vira 0/1 e mei_limite só aceita número', () => {
    const b = loadBackend();
    assert.equal(b.call('settings.save', { mei_ativo: true }).mei_ativo, '1'); assert.equal(b.call('settings.save', { mei_ativo: 'qualquer' }).mei_ativo, '0');
    assert.equal(b.call('settings.save', { mei_limite: '81000,50' }).mei_limite, '81000.5');
    assert.equal(b.call('settings.save', { mei_limite: 'abc' }).mei_limite, '81000.5');          // inválido: mantém o anterior
    assert.equal(b.call('settings.save', { mei_limite: '' }).mei_limite, '');
  });
  test('sem campo repetido (REG-067): o tipo de receita vem da categoria; a primeira resposta fica salva nela', () => {
    const b = loadBackend(); b.call('settings.save', { mei_ativo: '1' });
    const cat = b.cat('Balcão', 'entrada');
    const mk = x => Object.assign({ tipo: 'entrada', status: 'pago', valor: 10, data: '2026-12-02', categoria_id: cat.id, forma: 'pix' }, x || {});
    assert.throws(() => b.call('lancamentos.save', mk()), /comércio/);                                        // categoria ainda sem tipo e nada informado
    assert.equal(b.call('lancamentos.save', mk({ natureza: 'produto' })).natureza, 'produto');                 // 1ª vez: informa...
    assert.equal(b.call('categorias.list').find(c => c.id === cat.id).mei_natureza, 'produto');               // ...e a categoria guarda
    assert.equal(b.call('lancamentos.save', mk()).natureza, 'produto');                                        // 2ª vez: não precisa mais perguntar
    assert.equal(b.call('lancamentos.save', mk({ natureza: 'servico' })).natureza, 'servico');                 // exceção pontual ainda é possível
    assert.equal(b.call('categorias.list').find(c => c.id === cat.id).mei_natureza, 'produto');               // e não troca o padrão da categoria
  });
  test('categoria: define/limpa o tipo de receita; salvar sem o campo (ex.: inativar) não apaga; saída não guarda', () => {
    const b = loadBackend(); const cat = b.cat('Festas', 'entrada');
    b.call('categorias.save', { id: cat.id, nome: 'Festas', tipo: 'entrada', cor: '#112233', ativo: true, mei_natureza: 'servico' });
    assert.equal(b.call('categorias.list').find(c => c.id === cat.id).mei_natureza, 'servico');
    b.call('categorias.save', { id: cat.id, nome: 'Festas', tipo: 'entrada', cor: '#112233', ativo: false });
    assert.equal(b.call('categorias.list').find(c => c.id === cat.id).mei_natureza, 'servico');
    const sd = b.cat('Compras2', 'saida'); b.call('categorias.save', { id: sd.id, nome: 'Compras2', tipo: 'saida', cor: '#112233', ativo: true, mei_natureza: 'produto' });
    assert.equal(b.call('categorias.list').find(c => c.id === sd.id).mei_natureza || '', '');
  });
});
