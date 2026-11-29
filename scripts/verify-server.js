#!/usr/bin/env node
'use strict';
/**
 * Confere o servidor PUBLICADO (Apps Script) antes de liberar a PWA:
 *  1) a versão publicada é a mesma deste projeto (package.json);
 *  2) com APP_PIN definido: teste completo — bootstrap, lançamentos e painel (dia, mês e ano) respondem sem erro.
 * Sai com código 1 se algo estiver errado. Usado pelo deploy.ps1 (depois do deploy) e pelo GitHub Actions (antes do Pages).
 *
 *   node scripts/verify-server.js [--tentativas N]
 *   variáveis: APP_URL (padrão: pwa/config.js), APP_PIN (opcional), APP_VERSAO (padrão: package.json)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const dormir = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
const hojeISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

async function chamar(fetchImpl, url, route, payload, pin) {
  let res;
  try {
    res = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ route, payload: payload || {}, pin: pin || '' }), redirect: 'follow' });
  } catch (e) { throw new Error('não foi possível conectar ao servidor (' + ((e.cause && e.cause.code) || e.message) + ')'); }
  try { return await res.json(); }
  catch (e) { throw new Error('o servidor não respondeu JSON (HTTP ' + res.status + '). Confira se o app está publicado com acesso "Qualquer pessoa".'); }
}

async function verificar({ url, versaoEsperada, pin = '', fetchImpl = fetch, tentativas = 1, esperaMs = 0, hoje = hojeISO() }) {
  const linhas = []; let ok = true, versao = null, falha = null;

  // 1) versão publicada (repete enquanto o Google termina de publicar)
  for (let i = 1; i <= tentativas; i++) {
    try {
      const r = await chamar(fetchImpl, url, 'auth.status', {}, '');
      if (!r.ok) throw new Error(r.error || 'erro no servidor');
      versao = (r.data && r.data.versao) || ''; falha = null;
      if (versao === versaoEsperada) break;
    } catch (e) { falha = e; }
    if (i < tentativas) await dormir(esperaMs);
  }
  if (falha) return { ok: false, linhas: ['✖ ' + falha.message] };
  if (!versao) return { ok: false, linhas: ['✖ O servidor está numa versão ANTERIOR à 1.4.0 (não informa a versão). Publique o Apps Script antes: .\\scripts\\deploy.ps1'] };
  if (versao !== versaoEsperada) return { ok: false, linhas: [`✖ Servidor na versão ${versao}, mas este projeto é ${versaoEsperada}. Publique o Apps Script ANTES da PWA: .\\scripts\\deploy.ps1`] };
  linhas.push(`✔ Servidor publicado na versão ${versao} (igual ao projeto)`);

  // 2) teste completo (precisa do PIN, se o app tiver PIN)
  if (!pin) { linhas.push('• Teste completo pulado (defina APP_PIN para executá-lo)'); return { ok, linhas }; }
  const rotas = [['auth.check', {}], ['core.bootstrap', {}], ['lancamentos.list', { mes: hoje.slice(0, 7) }],
    ['dashboard.summary', { periodo: 'dia', ref: hoje, hoje }], ['dashboard.summary', { periodo: 'mes', ref: hoje.slice(0, 7), hoje }], ['dashboard.summary', { periodo: 'ano', ref: hoje.slice(0, 4), hoje }]];
  for (const [rota, payload] of rotas) {
    const nome = rota + (payload.periodo ? ` (${payload.periodo})` : '');
    try {
      const r = await chamar(fetchImpl, url, rota, payload, pin);
      if (r.ok) linhas.push(`✔ ${nome}`); else { ok = false; linhas.push(`✖ ${nome}: ${r.error}`); }
    } catch (e) { ok = false; linhas.push(`✖ ${nome}: ${e.message}`); }
  }
  return { ok, linhas };
}

async function main() {
  const args = process.argv.slice(2), i = args.indexOf('--tentativas');
  const w = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pwa', 'config.js'), 'utf8'), { window: w });
  const url = process.env.APP_URL || w.APP_CONFIG.APP_URL;
  const versaoEsperada = process.env.APP_VERSAO || JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const r = await verificar({ url, versaoEsperada, pin: process.env.APP_PIN || '', tentativas: i > -1 ? Number(args[i + 1]) : 1, esperaMs: 6000 });
  r.linhas.forEach(l => console.log(l));
  // Define o código de saída e deixa o Node encerrar sozinho: encerrar de forma forçada logo após um fetch derruba o Node no Windows (0xC0000409).
  process.exitCode = r.ok ? 0 : 1;
}

module.exports = { verificar };
if (require.main === module) main().catch(e => { console.error('✖ ' + e.message); process.exitCode = 1; });
