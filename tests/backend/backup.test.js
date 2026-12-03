'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadBackend } = require('../helpers/gas-mock');

/** Drive/Script/UrlFetch de mentirinha: pasta com arquivos, cópias, lixeira e gatilhos. */
function montar() {
  const b = loadBackend(), drive = { arquivos: [], pastas: [], lixo: [], seq: 0 }, gat = [];
  const arq = (nome, extra) => { const a = Object.assign({ id: 'f' + (++drive.seq), nome, trashed: false, criado: new Date('2026-12-02T06:00:00Z') }, extra);
    return Object.assign(a, { getId: () => a.id, getName: () => a.nome, getUrl: () => 'https://drive/' + a.id, getSize: () => 2048, getDateCreated: () => a.criado, setTrashed: v => { a.trashed = v; if (v) drive.lixo.push(a.id); },
      makeCopy: (n, pasta) => { const c = arq(n); c.pasta = pasta; drive.arquivos.push(c); return c; } }); };
  const planilha = arq('Planilha mãe'); planilha.getId = () => 'SS1'; drive.arquivos.push(planilha);
  const pasta = id => { const p = { id, getId: () => id, getUrl: () => 'https://drive/folder/' + id, getName: () => 'DoSim Backups' };
    p.getFiles = () => { const l = drive.arquivos.filter(a => a.pasta === p && !a.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; }; return p; };
  b.ctx.DriveApp = {
    createFolder: n => { const p = pasta('P' + (drive.pastas.length + 1)); p.nome = n; drive.pastas.push(p); return p; },
    getFolderById: id => { const p = drive.pastas.find(x => x.id === id); if (!p) throw new Error('Pasta não encontrada'); return p; },
    getFileById: id => drive.arquivos.find(a => a.id === id) || arq('x')
  };
  b.ctx.ScriptApp = {
    getProjectTriggers: () => gat.map(g => ({ getHandlerFunction: () => g.fn, __g: g })),
    deleteTrigger: t => { gat.splice(gat.indexOf(t.__g), 1); },
    newTrigger: fn => { const g = { fn }; const o = { timeBased: () => o, everyDays: n => { g.dias = n; return o; }, atHour: h => { g.hora = h; return o; }, create: () => { gat.push(g); return g; } }; return o; },
    getOAuthToken: () => 'TOKEN'
  };
  b.ctx.Utilities.base64Encode = bytes => Buffer.from(bytes).toString('base64');
  const chamadas = [];
  b.ctx.UrlFetchApp = { fetch: (url, o) => { chamadas.push([url, o]); return { getResponseCode: () => 200, getContent: () => [80, 75, 3, 4] }; } };
  b.props.SHEET_ID = 'SS1';
  return { b, drive, gat, chamadas };
}
const dias = (de, n) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(2026, 9, 1 + i)); return d.toISOString().slice(0, 10); });

describe('Backup — retenção (função pura)', () => {
  test('mantém os N diários mais novos + o mais recente de cada mês anterior; o resto sai', () => {
    const lista = dias(null, 61).map((data, i) => ({ id: 'a' + i, nome: 'x', data, tipo: 'auto' }));
    const { b } = montar();
    const r = b.ctx.backupSelecionarRemover(JSON.parse(JSON.stringify(lista)), 30, 12, 10);
    const manter = lista.filter(x => !r.includes(x.id)).map(x => x.data);
    assert.equal(manter.length, 31);
    assert.ok(manter.includes('2026-10-31')); assert.ok(!manter.includes('2026-10-30')); assert.ok(manter.includes('2026-11-01'));
  });
  test('backups manuais: guarda só os 10 mais novos, sem mexer nos automáticos', () => {
    const { b } = montar();
    const lista = dias(null, 12).map((data, i) => ({ id: 'm' + i, nome: 'x', data, tipo: 'manual' })).concat([{ id: 'auto1', nome: 'x', data: '2026-10-01', tipo: 'auto' }]);
    const r = b.ctx.backupSelecionarRemover(JSON.parse(JSON.stringify(lista)), 30, 12, 10);
    assert.deepEqual(Array.from(r).sort(), ['m0', 'm1']);
  });
});

describe('Backup — rotas', () => {
  test('backup.agora copia a planilha para a pasta "DoSim Backups", com data e tipo no nome', () => {
    const { b, drive } = montar();
    const r = b.call('backup.agora');
    assert.match(r.nome, /Backup \d{4}-\d{2}-\d{2} \d{4} manual$/); assert.equal(drive.pastas.length, 1);
    const cp = drive.arquivos.find(a => a.nome === r.nome); assert.ok(cp && cp.pasta === drive.pastas[0]);
    assert.ok(b.props.BACKUP_PASTA, 'guarda o id da pasta');
  });
  test('reaproveita a pasta nas vezes seguintes (e recria se foi apagada)', () => {
    const { b, drive } = montar();
    b.call('backup.agora'); b.call('backup.agora'); assert.equal(drive.pastas.length, 1);
    drive.pastas.length = 0; b.call('backup.agora'); assert.equal(drive.pastas.length, 1);
  });
  test('status: último backup, lista, pasta, auto desligado por padrão e 30 dias', () => {
    const { b } = montar();
    let s = b.call('backup.status'); assert.equal(s.auto, false); assert.equal(s.dias, 30); assert.deepEqual(s.lista, []); assert.equal(s.ultimo, null);
    b.call('backup.agora'); s = b.call('backup.status');
    assert.equal(s.lista.length, 1); assert.equal(s.lista[0].tipo, 'manual'); assert.match(s.lista[0].url, /^https:/); assert.equal(s.ultimo.ok, true); assert.ok(s.pastaUrl);
  });
  test('backup.auto liga um único gatilho diário de madrugada e desliga removendo-o', () => {
    const { b, gat } = montar();
    b.call('backup.auto', { ativo: true, dias: 14 }); b.call('backup.auto', { ativo: true, dias: 14 });
    assert.equal(gat.length, 1); assert.equal(gat[0].fn, 'backupDiario'); assert.equal(gat[0].dias, 1); assert.ok(gat[0].hora >= 1 && gat[0].hora <= 5);
    const s = b.call('backup.status'); assert.equal(s.auto, true); assert.equal(s.dias, 14);
    b.call('backup.auto', { ativo: false }); assert.equal(gat.length, 0); assert.equal(b.call('backup.status').auto, false);
  });
  test('dias de retenção inválidos caem no padrão (30)', () => {
    const { b } = montar(); b.call('backup.auto', { ativo: false, dias: 9999 }); assert.equal(b.call('backup.status').dias, 30);
  });
  test('backupDiario (gatilho) faz backup automático e registra falha sem estourar', () => {
    const { b, drive } = montar();
    b.ctx.backupDiario(); assert.ok(drive.arquivos.some(a => /auto$/.test(a.nome)));
    b.ctx.DriveApp.getFileById = () => { throw new Error('sem permissão'); };
    assert.doesNotThrow(() => b.ctx.backupDiario());
    const u = b.call('backup.status').ultimo; assert.equal(u.ok, false); assert.match(u.erro, /sem permissão/);
  });
  test('após o backup, aplica a retenção (apaga os mais antigos além do limite)', () => {
    const { b, drive } = montar(); b.call('backup.auto', { ativo: false, dias: 7 });
    for (let i = 0; i < 12; i++) b.call('backup.agora');
    assert.ok(drive.lixo.length >= 2, 'manuais acima de 10 vão para a lixeira');
  });
  test('backup.baixar devolve o .xlsx em base64 pelo export oficial, com token do próprio script', () => {
    const { b, chamadas } = montar();
    const r = b.call('backup.baixar');
    assert.match(r.nome, /\.xlsx$/); assert.equal(Buffer.from(r.base64, 'base64')[0], 80);
    assert.match(chamadas[0][0], /spreadsheets\/d\/SS1\/export\?format=xlsx/); assert.equal(chamadas[0][1].headers.Authorization, 'Bearer TOKEN');
  });
  test('backupAutorizar existe para o dono autorizar o Drive uma vez no editor', () => {
    const { b } = montar(); assert.equal(typeof b.ctx.backupAutorizar, 'function');
  });
});
