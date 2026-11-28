'use strict';
/** O verificador roda contra o BACKEND REAL (doPost) atrás de um servidor HTTP que imita o redirecionamento do Google (302 → /echo). */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { loadBackend } = require('../helpers/gas-mock');
const { verificar } = require('../../scripts/verify-server');

const abertos = [];
after(() => abertos.forEach(s => s.close()));

/** handler(corpoTexto) -> texto JSON. Responde como o Apps Script: POST /exec → 302 → GET /echo/n. */
async function servidor(handler) {
  const guardado = {}; let n = 0;
  const s = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/exec') {
      let corpo = ''; req.on('data', c => { corpo += c; });
      req.on('end', () => { guardado[++n] = handler(corpo); res.writeHead(302, { Location: `/echo/${n}` }); res.end(); });
    } else if (req.method === 'GET' && req.url.startsWith('/echo/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(guardado[req.url.split('/').pop()]);
    } else { res.writeHead(404); res.end(); }
  });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); abertos.push(s);
  return `http://127.0.0.1:${s.address().port}/exec`;
}
const real = (opts) => { const b = loadBackend(opts); return { b, handler: corpo => b.ctx.doPost({ postData: { contents: corpo } }).getContent() }; };
const VERSAO = () => loadBackend().run('APP_VERSAO_');

describe('verify-server — o que está NO AR', () => {
  test('servidor na versão certa: aprova (teste completo pulado sem PIN)', async () => {
    const url = await servidor(real().handler);
    const r = await verificar({ url, versaoEsperada: VERSAO() });
    assert.equal(r.ok, true); assert.match(r.linhas[0], /✔ Servidor publicado na versão/); assert.match(r.linhas[1], /pulado/);
  });

  test('com PIN: roda bootstrap, lançamentos e o painel dia/mês/ano e aprova', async () => {
    const url = await servidor(real({ props: { APP_PIN: '1234' } }).handler);
    const r = await verificar({ url, versaoEsperada: VERSAO(), pin: '1234', hoje: '2026-11-23' });
    assert.equal(r.ok, true);
    for (const t of ['auth.check', 'core.bootstrap', 'lancamentos.list', 'dashboard.summary (dia)', 'dashboard.summary (mes)', 'dashboard.summary (ano)']) assert.ok(r.linhas.some(l => l.includes('✔ ' + t)), t);
  });

  test('PIN errado: reprova com a mensagem do servidor', async () => {
    const url = await servidor(real({ props: { APP_PIN: '1234' } }).handler);
    const r = await verificar({ url, versaoEsperada: VERSAO(), pin: '0000', hoje: '2026-11-23' });
    assert.equal(r.ok, false); assert.ok(r.linhas.some(l => /PIN incorreto/.test(l)));
  });

  test('servidor ANTIGO (não informa a versão): reprova e manda publicar o Apps Script', async () => {
    const url = await servidor(() => JSON.stringify({ ok: true, data: { required: false, brand: {} } }));
    const r = await verificar({ url, versaoEsperada: '1.4.0' });
    assert.equal(r.ok, false); assert.match(r.linhas[0], /ANTERIOR à 1\.4\.0/); assert.match(r.linhas[0], /deploy\.ps1/);
  });

  test('servidor em outra versão: reprova mostrando as duas', async () => {
    const url = await servidor(() => JSON.stringify({ ok: true, data: { versao: '1.2.0' } }));
    const r = await verificar({ url, versaoEsperada: '1.4.0' });
    assert.equal(r.ok, false); assert.match(r.linhas[0], /1\.2\.0.*1\.4\.0/);
  });

  test('pega o erro do painel no servidor antigo (o "reading \'slice\'" que derrubou a produção)', async () => {
    const url = await servidor(corpo => {
      const { route } = JSON.parse(corpo);
      if (route === 'auth.status') return JSON.stringify({ ok: true, data: { versao: '1.4.0' } });
      if (route === 'dashboard.summary') return JSON.stringify({ ok: false, error: "Cannot read properties of undefined (reading 'slice')" });
      return JSON.stringify({ ok: true, data: {} });
    });
    const r = await verificar({ url, versaoEsperada: '1.4.0', pin: 'x', hoje: '2026-11-23' });
    assert.equal(r.ok, false); assert.ok(r.linhas.some(l => /dashboard\.summary \(dia\).*reading 'slice'/.test(l)));
  });

  test('espera a publicação propagar: versão antiga nas primeiras tentativas, certa depois', async () => {
    let chamadas = 0;
    const url = await servidor(() => JSON.stringify({ ok: true, data: { versao: ++chamadas < 3 ? '1.3.0' : '1.4.0' } }));
    const r = await verificar({ url, versaoEsperada: '1.4.0', tentativas: 5, esperaMs: 1 });
    assert.equal(r.ok, true); assert.equal(chamadas, 3);
  });

  test('sem conexão: reprova com mensagem clara', async () => {
    const r = await verificar({ url: 'http://127.0.0.1:9/exec', versaoEsperada: '1.4.0' });
    assert.equal(r.ok, false); assert.match(r.linhas[0], /não foi possível conectar/);
  });

  test('resposta que não é JSON (página de login do Google): explica o que conferir', async () => {
    const url = await servidor(() => '<html>Faça login</html>');
    const r = await verificar({ url, versaoEsperada: '1.4.0' });
    assert.equal(r.ok, false); assert.match(r.linhas[0], /Qualquer pessoa/);
  });
});

describe('verify-server — linha de comando (usada pelo deploy.ps1 e pelo GitHub Actions)', () => {
  const rodar = (url, env = {}) => new Promise(resolve => {
    const p = spawn(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'verify-server.js')], { env: { ...process.env, APP_URL: url, ...env } });
    let out = ''; p.stdout.on('data', d => { out += d; }); p.on('close', code => resolve({ code, out }));
  });
  test('código de saída 0 quando está tudo certo', async () => {
    const url = await servidor(real().handler);
    const r = await rodar(url, { APP_VERSAO: VERSAO() }); assert.equal(r.code, 0); assert.match(r.out, /✔/);
  });
  test('código de saída 1 (bloqueia o deploy) quando o servidor está desatualizado', async () => {
    const url = await servidor(() => JSON.stringify({ ok: true, data: { versao: '0.9.0' } }));
    const r = await rodar(url, { APP_VERSAO: '1.4.0' }); assert.equal(r.code, 1); assert.match(r.out, /✖/);
  });
});
