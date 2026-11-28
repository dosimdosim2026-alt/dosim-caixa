'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFront } = require('../helpers/front');

const ARQ = ['js_core.html', 'js_sobre.html', 'js_auth.html'];
const f = loadFront(ARQ);
const info = f.run('APP_INFO');
const sobre = (srv, modo = 'Aplicativo instalado (PWA)', gas = false) => f.eval(`sobreHtml(APP_INFO, ${JSON.stringify(srv)}, ${JSON.stringify(modo)}, ${gas})`);

describe('Versões — comparação e situação', () => {
  const cmp = (a, b) => f.eval(`cmpVersao(${JSON.stringify(a)}, ${JSON.stringify(b)})`);
  test('compara números, não texto (1.10.0 > 1.9.0)', () => {
    assert.equal(cmp('1.4.0', '1.4.0'), 0); assert.equal(cmp('1.4.0', '1.3.9'), 1); assert.equal(cmp('1.9.0', '1.10.0'), -1); assert.equal(cmp('2.0.0', '1.99.99'), 1);
  });
  test('versão vazia/indefinida é mais antiga que qualquer outra', () => {
    assert.equal(cmp('', '1.0.0'), -1); assert.equal(cmp(undefined, '0.0.1'), -1); assert.equal(cmp('1.0.0', ''), 1); assert.equal(cmp('', ''), 0);
  });
  const sit = (t, s, m) => f.eval(`situacaoVersao(${JSON.stringify(t)}, ${JSON.stringify(s)}, ${JSON.stringify(m)})`);
  test('em dia / tela atrás do servidor / servidor atrás da tela / servidor antigo demais', () => {
    assert.equal(sit('1.4.0', '1.4.0', '1.4.0'), 'ok');
    assert.equal(sit('1.4.0', '1.5.0', '1.4.0'), 'servidor-novo');
    assert.equal(sit('1.5.0', '1.4.0', '1.4.0'), 'diferente');
    assert.equal(sit('1.4.0', '1.3.0', '1.4.0'), 'servidor-antigo');
    assert.equal(sit('1.4.0', '', '1.4.0'), 'servidor-antigo');           // servidor que nem informa a versão = anterior à 1.4.0
  });
  test('modo de execução', () => {
    assert.equal(f.eval("modoExecucao({ gas: true, standalone: false })"), 'Link do Apps Script (navegador)');
    assert.equal(f.eval("modoExecucao({ gas: false, standalone: true })"), 'Aplicativo instalado (PWA)');
    assert.equal(f.eval("modoExecucao({ gas: false, standalone: false })"), 'Navegador (PWA)');
  });
});

describe('Janela "Sobre" (ícone ⓘ)', () => {
  test('mostra a versão da tela e do servidor, com a data', () => {
    const h = sobre({ versao: info.versao, data: '2026-11-23' });
    assert.ok(h.includes(`v${info.versao} · 23/11/2026`)); assert.match(h, /Em dia/);
  });
  test('créditos do desenvolvedor: DevDias Tech Solutions', () => {
    const h = sobre({ versao: info.versao, data: '' });
    assert.match(h, /Desenvolvido por <b>DevDias Tech Solutions<\/b>/); assert.match(h, /© 2026 DevDias Tech Solutions/);
  });
  test('servidor desatualizado: aviso claro e etiqueta', () => {
    const h = sobre({ versao: '1.0.0', data: '' });
    assert.match(h, /Servidor antigo/); assert.match(h, /publicar o Apps Script/);
  });
  test('servidor que não informa a versão: "anterior à 1.4.0"', () => assert.match(sobre({ versao: '', data: '' }), /anterior à 1\.4\.0/));
  test('tela atrás do servidor: sugere atualizar o aplicativo', () => assert.match(sobre({ versao: '99.0.0', data: '' }), /Tela desatualizada[\s\S]*Atualizar aplicativo/));
  test('sem consulta (offline): avisa em vez de inventar versão', () => { const h = sobre(null); assert.match(h, /Não consultado/); assert.match(h, /sem internet/); });
  test('botão "Atualizar aplicativo" só na PWA (não no link do Apps Script)', () => {
    assert.match(sobre({ versao: info.versao, data: '' }, 'x', false), /data-upd/); assert.ok(!/data-upd/.test(sobre({ versao: info.versao, data: '' }, 'x', true)));
  });
  test('texto do servidor é escapado', () => assert.ok(!/<script>/.test(sobre({ versao: '<script>x</script>', data: '' }))));
});

describe('Atualizar aplicativo (limpa cache e recarrega)', () => {
  test('desregistra service workers, apaga os caches e recarrega', async () => {
    const reg = { n: 0 }, apagados = []; let recarregou = 0;
    const g = loadFront(ARQ, { globals: {
      navigator: { serviceWorker: { getRegistrations: async () => [{ unregister: async () => { reg.n++; } }, { unregister: async () => { reg.n++; } }] } },
      caches: { keys: async () => ['dosim-shell-1.3.0', 'outro'], delete: async k => { apagados.push(k); return true; } },
      location: { reload() { recarregou++; } } } });
    await g.eval('atualizarApp()');
    assert.equal(reg.n, 2); assert.deepEqual(apagados, ['dosim-shell-1.3.0', 'outro']); assert.equal(recarregou, 1);
  });
  test('mesmo se o navegador não suportar nada, ainda recarrega', async () => {
    let r = 0; const g = loadFront(ARQ, { globals: { navigator: {}, location: { reload() { r++; } } } });
    await g.eval('atualizarApp()'); assert.equal(r, 1);
  });
});

describe('Conferência de versões ao abrir o app (antes de carregar qualquer dado)', () => {
  const dec = (t, s, m, j) => f.eval(`Versao.decidir(${JSON.stringify(t)}, ${JSON.stringify(s)}, ${JSON.stringify(m)}, ${JSON.stringify(j)})`);
  test('servidor antigo → bloqueia; em dia → segue; tela atrás → atualiza uma vez por versão', () => {
    assert.equal(dec('1.4.0', '1.3.0', '1.4.0', ''), 'bloquear'); assert.equal(dec('1.4.0', '', '1.4.0', ''), 'bloquear');
    assert.equal(dec('1.4.0', '1.4.0', '1.4.0', ''), 'seguir');
    assert.equal(dec('1.4.0', '1.5.0', '1.4.0', ''), 'atualizar'); assert.equal(dec('1.4.0', '1.5.0', '1.4.0', '1.5.0'), 'seguir');   // sem laço de recarga
    assert.equal(dec('1.4.0', '1.5.0', '1.4.0', null), 'seguir');                                                                       // sem armazenamento: não arrisca laço
    assert.equal(dec('1.5.0', '1.4.0', '1.4.0', ''), 'seguir');                                                                         // servidor mais velho, mas compatível
  });

  const abrir = (versaoServidor, extra = {}) => {
    const store = extra.store || new Map(); let recarregou = 0;
    const g = loadFront(ARQ, { api: r => (r === 'auth.status' ? { required: false, brand: {}, ...(versaoServidor === undefined ? {} : { versao: versaoServidor }) } : {}),
      globals: { location: { reload() { recarregou++; } }, navigator: {}, localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } } });
    const fim = Promise.race([g.eval('Auth.ensure()').then(() => 'seguiu'), new Promise(r => setTimeout(() => r('parou'), 40))]);
    return { g, fim, recarregou: () => recarregou, store };
  };
  test('servidor sem versão (antigo): PARA e não pede nenhum dado ao servidor', async () => {
    const a = abrir(undefined); assert.equal(await a.fim, 'parou');
    assert.deepEqual(a.g.apiCalls.map(c => c.route), ['auth.status']);                // nada de core.bootstrap / dashboard.summary
  });
  test('servidor na mesma versão: segue normalmente', async () => { const a = abrir(info.versao); assert.equal(await a.fim, 'seguiu'); });
  test('tela atrás do servidor: atualiza uma vez; na segunda abertura segue (sem laço)', async () => {
    const store = new Map();
    const a = abrir('99.0.0', { store }); assert.equal(await a.fim, 'parou'); assert.equal(a.recarregou(), 1);
    const b = abrir('99.0.0', { store }); assert.equal(await b.fim, 'seguiu'); assert.equal(b.recarregou(), 0);
  });
});
