'use strict';
/**
 * REGRESSÕES — um bug corrigido = um teste aqui, com ID fixo (REG-nnn).
 * Regra de ouro: escreva o teste ANTES de corrigir (ele deve falhar), corrija, e só então publique.
 * Cada ID precisa constar no CHANGELOG.md (um teste em tests/static/docs.test.js confere).
 * Veja TESTING.md.
 */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadBackend, GAS_DIR } = require('../helpers/gas-mock');
const { loadFront, loadFullApp, scriptOf } = require('../helpers/front');
const ROOT_ = path.join(__dirname, '..', '..');

describe('REG-001 — datas viravam objeto Date no Sheets e apareciam trocadas/quebradas', () => {
  test('data gravada sem formato de texto volta como "aaaa-mm-dd"', () => {
    const b = loadBackend();
    const sh = b.ss.insertSheet('lancamentos');                                   // aba antiga: sem formato de texto
    sh.getRange(1, 1, 1, 8).setValues([['id', 'data', 'tipo', 'categoria_id', 'descricao', 'valor', 'status', 'criado_em']]);
    sh.appendRow(['L1', '2026-11-10', 'entrada', 'c1', 'Venda', 100, 'pago', '2026-11-01 10:00:00']);
    assert.equal(typeof sh.rows[1][1], 'object', 'pré-condição: o Sheets converteu em Date');
    assert.equal(b.call('lancamentos.list')[0].data, '2026-11-10');
  });
});

describe('REG-002 — abas antigas não ganhavam colunas novas (dados novos se perdiam)', () => {
  test('a aba "lancamentos" de 8 colunas é migrada para o schema atual sem perder dados', () => {
    const b = loadBackend();
    const sh = b.ss.insertSheet('lancamentos');
    sh.getRange(1, 1, 1, 8).setValues([['id', 'data', 'tipo', 'categoria_id', 'descricao', 'valor', 'status', 'criado_em']]);
    sh.appendRow(['L1', '2026-11-10', 'entrada', 'c1', 'Venda antiga', 100, 'pago', '2026-11-01 10:00:00']);
    const linhas = b.call('lancamentos.list');
    assert.deepEqual(sh.rows[0], b.run('SCHEMAS.lancamentos'));
    assert.equal(linhas[0].descricao, 'Venda antiga'); assert.equal(linhas[0].valor, 100);
    assert.equal(linhas[0].forma, ''); assert.equal(linhas[0].contato_nome, '');
    assert.doesNotThrow(() => b.lanc({ forma: 'pix', contato_nome: 'Ana' }));      // gravar nas colunas novas funciona
    assert.equal(b.call('lancamentos.list').length, 2);
  });
});

describe('REG-003 — manifesto com BOM travava o clasp ("Invalid manifest file")', () => {
  test('appsscript.json começa com "{", não com bytes de BOM', () => {
    assert.equal(fs.readFileSync(path.join(GAS_DIR, 'appsscript.json'))[0], 0x7B);
  });
});

describe('REG-004 — gráfico dos 6 meses estourava a tela do celular (rolagem horizontal longa)', () => {
  test('nenhum conteúdo do SVG passa da largura disponível', () => {
    const f = loadFront(['js_core.html', 'js_dashboard.html']);
    const serie = [1, 2, 3, 4, 5, 6].map(i => ({ mes: `2026-0${i}`, entradas: i * 15000.5, saidas: i * 7000.25 }));
    for (const W of [252, 320, 360, 390, 430]) {
      const s = f.eval(`lineChartSvg(${JSON.stringify(serie)}, ${W})`);
      assert.match(s, new RegExp(`<svg [^>]*width="${W}"`));                       // o SVG tem exatamente a largura do cartão
      for (const m of s.matchAll(/<circle cx="([\d.]+)" cy="[\d.]+" r="([\d.]+)"/g)) assert.ok(+m[1] + +m[2] <= W, `ponto fora da tela em ${W}px`);
    }
  });
});

describe('REG-005 — valores monetários exigem máscara bancária (1000 → R$ 10,00)', () => {
  test('digitar 1000 mostra R$ 10,00 e o valor lido é 10', () => {
    const f = loadFront(['js_core.html']);
    assert.equal(f.eval("maskMoney('1000')"), 'R$ 10,00');
    assert.equal(f.eval("parseMoney(maskMoney('1000'))"), 10);
  });
});

describe('REG-006 — atualizar um registro não pode trocar id nem criado_em', () => {
  test('patch com id/criado_em é ignorado nesses campos', () => {
    const b = loadBackend();
    const r = b.run("Db.insert('categorias', { nome: 'X', tipo: 'saida', cor: '#000000', ativo: true })");
    const u = b.run(`Db.update('categorias', '${r.id}', { id: 'outro', criado_em: '1999-01-01', nome: 'Y' })`);
    assert.equal(u.id, r.id); assert.equal(u.criado_em, r.criado_em); assert.equal(u.nome, 'Y');
  });
});

describe('REG-007 — a trava (LockService) ficava presa quando a gravação falhava', () => {
  test('após erro em update/remove não há trava aberta', () => {
    const b = loadBackend();
    b.run("Db.list('categorias')");
    assert.throws(() => b.run("Db.update('categorias', 'nao-existe', { nome: 'Y' })"));
    assert.throws(() => b.run("Db.remove('categorias', 'nao-existe')"));
    assert.equal(b.locks.held, 0); assert.ok(b.locks.total >= 2);
  });
});

describe('REG-008 — o link do Apps Script continua podendo ser embutido em iframe (uso opcional)', () => {
  test('doGet usa XFrameOptionsMode.ALLOWALL', () => {
    const b = loadBackend(); b.ctx.doGet();
    assert.ok(b.html.calls.some(c => c[0] === 'xframe' && c[1] === 'ALLOWALL'));
  });
});

describe('REG-009 — ícone inexistente deixava um item do menu em branco', () => {
  test('todo módulo e grupo usa um ícone cadastrado em ICONS', () => {
    const a = loadFullApp();
    const icons = Object.keys(a.run('ICONS'));
    for (const i of a.run('App.mods.map(m => m.icon)')) assert.ok(icons.includes(i), i);
  });
});

describe('REG-010 — ações disparavam duas vezes (ouvintes de clique acumulavam entre telas)', () => {
  test('App.go troca o elemento #view por um clone limpo a cada navegação', () => {
    const core = scriptOf('js_core.html');
    const go = core.slice(core.indexOf('async go('));
    assert.match(go, /cloneNode\(false\)/); assert.match(go, /replaceWith\(/);
  });
});

describe('REG-011 — a troca de abas "Cadastros" apagava o destaque (segmentos sem data-f)', () => {
  test('bindSeg só atua em .seg[data-f]', () => {
    const core = scriptOf('js_core.html');
    const bind = core.slice(core.indexOf('function bindSeg'), core.indexOf('function monthBar'));
    assert.equal((bind.match(/\.seg\[data-f\]/g) || []).length, 2, 'tanto o paint quanto o clique devem filtrar por [data-f]');
  });
});

describe('REG-012 — com PIN ativo o app precisa pedir o PIN antes de carregar qualquer dado', () => {
  test('App.start chama Auth.ensure() antes do core.bootstrap', () => {
    const core = scriptOf('js_core.html');
    const start = core.slice(core.indexOf('async start()'));
    assert.ok(start.indexOf('Auth.ensure()') > -1 && start.indexOf('Auth.ensure()') < start.indexOf("'core.bootstrap'"));
  });
});

describe('REG-013 — a PWA embutia o app em iframe: ficava 300x150 e depois nem carregava', () => {
  test('a PWA não usa iframe', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', '..', 'pwa', 'index.html'), 'utf8');
    assert.ok(!/<iframe/i.test(html));
  });
});

describe('REG-014 — PWA em iframe quebrava no celular (erro do Drive com várias contas Google; 401 em aba anônima)', () => {
  test('a PWA fala com o Apps Script por fetch "simples": POST text/plain, sem cookies e sem cabeçalhos extras', async () => {
    const chamadas = [];
    const f = loadFront(['js_core.html'], { noGoogle: true, appConfig: { APP_URL: 'https://script.google.com/macros/s/X/exec' },
      globals: { fetch: async (u, init) => { chamadas.push(init); return { json: async () => ({ ok: true, data: 1 }) }; } } });
    assert.equal(await f.eval("API.call('categorias.list')"), 1);
    assert.equal(chamadas[0].credentials, 'omit'); assert.equal(chamadas[0].method, 'POST');
    assert.deepEqual(Object.keys(chamadas[0].headers), ['Content-Type']);
    assert.match(chamadas[0].headers['Content-Type'], /^text\/plain/);
  });
  test('o servidor tem doPost e responde JSON', () => {
    const b = loadBackend();
    const r = JSON.parse(b.ctx.doPost({ postData: { contents: JSON.stringify({ route: 'auth.status' }) } }).getContent());
    assert.equal(r.ok, true);
  });
});

describe('REG-015 — contas de outros meses não apareciam no painel (só pendências do mês pela data do lançamento)', () => {
  test('conta vencida em mês anterior e conta de mês futuro aparecem no radar de contas a pagar', () => {
    const b = loadBackend();
    for (const v of ['2026-08-10', '2027-02-10']) b.lanc({ tipo: 'saida', status: 'pendente', valor: v === '2026-08-10' ? 40 : 60, vencimento: v, data: '2026-11-01' });
    const d = b.call('dashboard.summary', { mes: '2026-11', hoje: '2026-11-22' });
    assert.equal(d.contasPagar.total, 100); assert.equal(d.contasPagar.vencidas.total, 40); assert.equal(d.aPagar, 0);
  });
});

describe('REG-016 — compra parcelada exigia lançar cada parcela à mão e o vencimento se misturava com a data do lançamento', () => {
  test('uma compra em 3x gera 3 parcelas, cada uma com o seu vencimento, mantendo a data do lançamento', () => {
    const b = loadBackend();
    const ps = b.lanc({ tipo: 'saida', valor: 300, data: '2026-11-10', vencimento: '2026-12-05', parcelado: true, parcelas: 3, descricao: 'Fogão' });
    assert.deepEqual(ps.map(p => p.vencimento), ['2026-12-05', '2027-01-05', '2027-02-05']);
    assert.ok(ps.every(p => p.data === '2026-11-10' && p.valor === 100));
  });
  test('o mês de caixa de cada parcela segue o vencimento (não a data do lançamento)', () => {
    const b = loadBackend();
    b.lanc({ tipo: 'saida', valor: 300, data: '2026-11-10', vencimento: '2026-12-05', parcelado: true, parcelas: 3 });
    assert.equal(b.call('lancamentos.list', { mes: '2026-11' }).length, 0);
    assert.equal(b.call('lancamentos.list', { mes: '2026-12' }).length, 1);
    assert.equal(b.call('dashboard.summary', { mes: '2026-12', hoje: '2026-11-22' }).aPagar, 100);
  });
});

const somaPainel = (b, p) => b.call('dashboard.summary', { hoje: '2026-12-31', ...p });

describe('REG-017 — conta paga contava no mês do vencimento/lançamento e não no dia em que o dinheiro saiu', () => {
  test('pagar em dezembro uma conta de novembro move a saída para dezembro (dia, mês e ano)', () => {
    const b = loadBackend();
    const l = b.lanc({ tipo: 'saida', valor: 250, data: '2026-10-28', vencimento: '2026-11-30', status: 'pendente' });
    b.call('lancamentos.baixa', { id: l.id, data_pagamento: '2027-01-02' });
    assert.equal(somaPainel(b, { periodo: 'mes', ref: '2026-11' }).saidas, 0);
    assert.equal(somaPainel(b, { periodo: 'dia', ref: '2027-01-02' }).saidas, 250);
    assert.equal(somaPainel(b, { periodo: 'ano', ref: '2027' }).saidas, 250); assert.equal(somaPainel(b, { periodo: 'ano', ref: '2026' }).saidas, 0);
  });
});

describe('REG-018 — tela nova falando com servidor antigo mostrava erro técnico ("reading \'slice\'") em vez de avisar', () => {
  test('servidor que não informa a versão (anterior à 1.4.0) bloqueia a tela com aviso, antes de pedir qualquer dado', async () => {
    const g = loadFront(['js_core.html', 'js_sobre.html', 'js_auth.html'], { api: r => (r === 'auth.status' ? { required: false, brand: {} } : {}), globals: { location: { reload() {} }, navigator: {} } });
    const fim = await Promise.race([g.eval('Auth.ensure()').then(() => 'seguiu'), new Promise(r => setTimeout(() => r('parou'), 40))]);
    assert.equal(fim, 'parou'); assert.deepEqual(g.apiCalls.map(c => c.route), ['auth.status']);
  });
  test('App.start confere as versões (Auth.ensure) antes de carregar o bootstrap', () => {
    const core = scriptOf('js_core.html'), auth = scriptOf('js_auth.html');
    assert.ok(core.indexOf('Auth.ensure()') < core.indexOf("'core.bootstrap'")); assert.match(auth, /await Versao\.verificar\(\)/);
  });
  test('o painel enviava periodo/ref a um servidor que só entendia "mes": o servidor novo aceita os dois formatos', () => {
    const b = loadBackend();
    assert.equal(b.call('dashboard.summary', { mes: '2026-11', hoje: '2026-11-23' }).periodo, 'mes');
    assert.equal(b.call('dashboard.summary', { periodo: 'dia', ref: '2026-11-23', hoje: '2026-11-23' }).periodo, 'dia');
  });
});

describe('REG-019 — rótulo do período saía "Qui., 01 De Out. De 2026" (maiúscula em "de")', () => {
  test('só a primeira letra do rótulo é maiúscula (sem text-transform: capitalize)', () => {
    const css = fs.readFileSync(path.join(GAS_DIR, 'css.html'), 'utf8');
    const mbar = css.match(/\.mbar\{[^}]*\}/)[0];
    assert.ok(!/capitalize/.test(mbar)); assert.match(css, /\.mbar span::first-letter\{text-transform:uppercase\}/);
  });
});

describe('REG-020 — a PWA podia ir ao ar com o servidor (Apps Script) desatualizado', () => {
  test('o GitHub Actions confere o servidor publicado antes de publicar o Pages', () => {
    const ci = fs.readFileSync(path.join(ROOT_, '.github', 'workflows', 'ci.yml'), 'utf8');
    assert.ok(ci.indexOf('verify-server.js') > -1 && ci.indexOf('verify-server.js') < ci.indexOf('actions/deploy-pages'));
  });
  test('publicar.ps1 só envia a PWA depois de o deploy do Apps Script ter sido conferido', () => {
    const p = fs.readFileSync(path.join(ROOT_, 'scripts', 'publicar.ps1'), 'utf8');
    assert.ok(p.indexOf('deploy.ps1') > -1 && p.indexOf('deploy.ps1') < p.lastIndexOf('git push'));   // lastIndexOf: o comando real, não o comentário
  });
});

describe('REG-021 — o verify-server derrubava o Node no Windows (process.exit logo após fetch) e o deploy acusava servidor reprovado', () => {
  const semComentarios = txt => txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');   // comentários podem citar process.exit() sem problema
  const fonte = () => semComentarios(fs.readFileSync(path.join(ROOT_, 'scripts', 'verify-server.js'), 'utf8'));
  test('nenhum script que usa fetch chama process.exit() (usa process.exitCode e deixa o Node encerrar sozinho)', () => {
    const scripts = fs.readdirSync(path.join(ROOT_, 'scripts')).filter(f => f.endsWith('.js'));
    for (const f of scripts) {
      const src = semComentarios(fs.readFileSync(path.join(ROOT_, 'scripts', f), 'utf8'));
      if (/\bfetch\b/.test(src)) assert.ok(!/process\.exit\s*\(/.test(src), f + ' usa fetch e process.exit()');
    }
  });
  test('verify-server.js define o código de saída com process.exitCode', () => assert.match(fonte(), /process\.exitCode\s*=/));
  test('o teste ignora comentários: process.exit() citado em comentário não conta', () => {
    assert.equal(/process\.exit\s*\(/.test(semComentarios('// não use process.exit(1)\n/* nem process.exit(0) */\nconst a = 1;')), false);
    assert.equal(/process\.exit\s*\(/.test(semComentarios('const a = 1; process.exit(1);')), true);
    assert.match(semComentarios("const u = 'https://x.com'; process.exitCode = 1;"), /process\.exitCode/);     // URL não é comentário
  });
});

describe('REG-022 — a splash sumia antes da primeira tela carregar e deixava aparecer o "Carregando…" em branco', () => {
  const core = () => fs.readFileSync(path.join(ROOT_, 'apps-script', 'js_core.html'), 'utf8');
  test('App.start espera a primeira tela terminar (await this.go) e só então esconde a splash', () => {
    assert.match(core(), /await this\.go\(this\.mods\[0\]\.id\);\s*Splash\.hide\(\)/);
  });
});

describe('REG-023 — celular: arrastar a tela espremia o cabeçalho/barra inferior (rolagem do documento)', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'apps-script', 'css.html'), 'utf8');
  test('no celular só o #view rola; o documento fica travado', () => {
    assert.match(css, /layout-celular[\s\S]*html,body\{[^}]*overflow:hidden/); assert.match(css, /main#view\{[^}]*overflow-y:auto/);
  });
});

describe('REG-049 — "Novo lançamento" fica no topo da sidebar, antes da navegação', () => {
  test('o botão da sidebar vem depois da marca e antes da lista de navegação', () => {
    const c = fs.readFileSync(path.join(ROOT_, 'apps-script/js_core.html'), 'utf8');
    const side = c.slice(c.indexOf('<aside class="side">'), c.indexOf('</aside>'));
    assert.ok(side.indexOf('brand-name') < side.indexOf('side-new') && side.indexOf('side-new') < side.indexOf('grow-nav'));
  });
});

describe('REG-050 — botão "Novo lançamento" da sidebar é único em altura e largura', () => {
  test('tem altura e largura próprias e não estica na coluna', () => {
    const css = fs.readFileSync(path.join(ROOT_, 'apps-script/css.html'), 'utf8');
    const m = css.match(/\.side-new\{([^}]*)\}/); assert.ok(m, 'regra .side-new não encontrada');
    assert.match(m[1], /align-self:flex-start/); assert.match(m[1], /height:var\(--new-h\)/); assert.match(m[1], /min-width:var\(--new-w\)/);
    assert.match(m[1], /height:var\(--new-h\)/);
    // em qualquer densidade o botão é mais alto que os itens do menu e mais estreito que a coluna
    for (const bloco of css.match(/:root\{--sb-w:[^}]*\}/g)) {
      const v = k => Number(bloco.match(new RegExp('--' + k + ':(\\d+)px'))[1]);
      assert.ok(v('new-h') > v('nav-h'), bloco); assert.ok(v('new-w') < v('sb-w') - 28, bloco);
    }
  });
  test('REG-054: telas de notebook (até 1400 px) usam densidade compacta e a barra lateral cabe em ~630 px de altura', () => {
    const css = fs.readFileSync(path.join(ROOT_, 'apps-script/css.html'), 'utf8');
    assert.match(css, /@media\(min-width:900px\) and \(max-width:1400px\)\{\s*:root\{--sb-w:228px/);
    assert.match(css, /--ring:64px/); assert.match(css, /--fs:13\.5px/);
    assert.match(css, /\.grow-nav\{[^}]*overflow-y:auto/);   // se faltar altura, o menu rola em vez de cortar o rodapé
  });

describe('REG-056 — sidebar refinada: Geist, ícones Tabler, títulos de seção com filete, botão Novo em pílula', () => {
  const css = fs.readFileSync(path.join(ROOT_, 'apps-script/css.html'), 'utf8');
  const core = fs.readFileSync(path.join(ROOT_, 'apps-script/js_core.html'), 'utf8');
  const idx = fs.readFileSync(path.join(ROOT_, 'apps-script/index.html'), 'utf8');
  test('a fonte do app inteiro é a Geist (carregada no index e usada em --font)', () => {
    assert.match(idx, /family=Geist:wght@/); assert.match(css, /--font:'Geist'/); assert.ok(!/Plus.Jakarta/.test(idx + css));
  });
  test('ícones: um conjunto só (Tabler), traço 1,75, e os usados pelos menus existem', () => {
    assert.match(core, /stroke-width="1\.75"/);
    for (const n of ['home', 'list', 'box', 'users', 'tag', 'settings', 'info', 'plus', 'moon', 'sun']) assert.match(core, new RegExp('\\n  ' + n + ":'<"), n);
  });
  test('título de seção: caixa alta pequena com filete; item ativo sem anel e sem barra lateral', () => {
    assert.match(css, /\.grp-t\{display:flex;[^}]*text-transform:uppercase[^}]*\}\.grp-t::after\{[^}]*height:1px/);
    assert.ok(!/\.side \.nav\.on::before/.test(css)); assert.match(css, /\.side \.nav\.on\{background:var\(--surface-2\)/);
  });
  test('botão Novo em pílula; logo da empresa maior (76 px, 64 px no notebook)', () => {
    assert.match(css, /\.side-new\{[^}]*border-radius:99px/); assert.match(css, /--ring:76px/); assert.match(css, /--ring:64px/);
  });
});
});
