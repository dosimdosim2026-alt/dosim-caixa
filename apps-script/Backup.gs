/**
 * BACKUP da planilha (banco de dados do app).
 *  - Manual: "Fazer backup agora" copia a planilha para a pasta "DoSim Backups" do Drive.
 *  - Automático: gatilho diário (madrugada) que faz a mesma cópia.
 *  - Retenção: guarda os N dias mais recentes + o último backup de cada mês (12 meses); manuais: os 10 mais novos.
 *  - Download: exporta a planilha em .xlsx para guardar fora do Google.
 * Nome da cópia: "<Empresa> Backup AAAA-MM-DD HHMM auto|manual" (a retenção lê data e tipo do nome).
 */
const BACKUP_DIAS_OPCOES_ = [7, 14, 30, 60, 90];
const BACKUP_MANUAIS_MAX_ = 10;
const BACKUP_MESES_ = 12;
const BACKUP_HORA_ = 3;

/** Decide quais backups apagar. lista: [{id, data:'AAAA-MM-DD', tipo:'auto'|'manual'}]. Devolve os ids a remover. */
function backupSelecionarRemover(lista, diarios, meses, manuais) {
  const desc = function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : (a.id < b.id ? 1 : -1); };
  const remover = [];
  const autos = lista.filter(function (x) { return x.tipo === 'auto'; }).sort(desc);
  const mans = lista.filter(function (x) { return x.tipo !== 'auto'; }).sort(desc);
  const meses_ = {};
  autos.slice(diarios).forEach(function (x) {
    const m = x.data.slice(0, 7), n = Object.keys(meses_).length;
    if (!meses_[m] && n < meses) meses_[m] = true;    // o mais novo de cada mês antigo fica
    else remover.push(x.id);
  });
  mans.slice(manuais).forEach(function (x) { remover.push(x.id); });
  return remover;
}

function backupProps_() { return PropertiesService.getScriptProperties(); }
function backupDias_() {
  const d = Number(backupProps_().getProperty('BACKUP_DIAS'));
  return BACKUP_DIAS_OPCOES_.indexOf(d) > -1 ? d : 30;
}
function backupAutoLigado_() {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'backupDiario'; });
}

function backupPasta_() {
  const pr = backupProps_(), id = pr.getProperty('BACKUP_PASTA');
  if (id) { try { const p = DriveApp.getFolderById(id); if (!(p.isTrashed && p.isTrashed())) return p; } catch (e) { /* apagada: recria */ } }
  const p = DriveApp.createFolder('DoSim Backups');
  pr.setProperty('BACKUP_PASTA', p.getId());
  return p;
}

function backupParse_(arq) {
  const m = /(\d{4}-\d{2}-\d{2}) (\d{4}) (auto|manual)$/.exec(arq.getName());
  if (!m) return null;
  return { id: arq.getId(), nome: arq.getName(), data: m[1], hora: m[2].slice(0, 2) + ':' + m[2].slice(2), tipo: m[3], url: arq.getUrl(), tamanho: arq.getSize() };
}

function backupLista_(pasta) {
  const it = pasta.getFiles(), out = [];
  while (it.hasNext()) { const b = backupParse_(it.next()); if (b) out.push(b); }
  return out.sort(function (a, b) { const x = a.data + a.hora, y = b.data + b.hora; return x < y ? 1 : x > y ? -1 : 0; });
}

function backupEmpresa_() { return String(settingsGet_().empresa || 'DoSim').replace(/[^\wÀ-ÿ .-]/g, '').trim() || 'DoSim'; }
function backupAgora_() { const tz = Session.getScriptTimeZone(); const d = new Date(); return { data: Utilities.formatDate(d, tz, 'yyyy-MM-dd'), hora: Utilities.formatDate(d, tz, 'HHmm') }; }

/** Faz a cópia e aplica a retenção. Registra o resultado (também a falha) em BACKUP_ULTIMO. */
function backupExecutar_(tipo) {
  const pr = backupProps_();
  try {
    const pasta = backupPasta_(), q = backupAgora_();
    const ssId = pr.getProperty('SHEET_ID') || Db.ss().getId();
    const nome = backupEmpresa_() + ' Backup ' + q.data + ' ' + q.hora + ' ' + tipo;
    const copia = DriveApp.getFileById(ssId).makeCopy(nome, pasta);
    const lista = backupLista_(pasta);
    backupSelecionarRemover(lista, backupDias_(), BACKUP_MESES_, BACKUP_MANUAIS_MAX_).forEach(function (id) { DriveApp.getFileById(id).setTrashed(true); });
    const ult = { ok: true, tipo: tipo, nome: nome, quando: q.data + ' ' + q.hora.slice(0, 2) + ':' + q.hora.slice(2), url: copia.getUrl() };
    pr.setProperty('BACKUP_ULTIMO', JSON.stringify(ult));
    return ult;
  } catch (e) {
    const q = backupAgora_();
    pr.setProperty('BACKUP_ULTIMO', JSON.stringify({ ok: false, tipo: tipo, erro: String(e && e.message || e), quando: q.data + ' ' + q.hora.slice(0, 2) + ':' + q.hora.slice(2) }));
    throw e;
  }
}

/** Gatilho diário (criado por backup.auto). Não propaga erro: a falha fica registrada no status. */
function backupDiario() { try { backupExecutar_('auto'); } catch (e) { console.error('Backup automático falhou: ' + e); } }

/** Rode UMA vez no editor do Apps Script (menu Executar) para autorizar o acesso ao Drive. */
function backupAutorizar() { DriveApp.getRootFolder && DriveApp.getRootFolder(); return 'Autorizado'; }

function backupLigar_() {
  backupDesligar_();
  ScriptApp.newTrigger('backupDiario').timeBased().everyDays(1).atHour(BACKUP_HORA_).create();
}
function backupDesligar_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backupDiario') ScriptApp.deleteTrigger(t); });
}

function backupStatus_() {
  const pr = backupProps_(), pid = pr.getProperty('BACKUP_PASTA');
  let lista = [], pastaUrl = '';
  if (pid) { try { const p = DriveApp.getFolderById(pid); lista = backupLista_(p).slice(0, 20); pastaUrl = p.getUrl(); } catch (e) { /* pasta apagada */ } }
  const u = pr.getProperty('BACKUP_ULTIMO');
  return { auto: backupAutoLigado_(), dias: backupDias_(), ultimo: u ? JSON.parse(u) : null, lista: lista, pastaUrl: pastaUrl };
}

function backupRoutes_() {
  return {
    'backup.status': backupStatus_,
    'backup.agora': function () { return backupExecutar_('manual'); },
    'backup.auto': function (p) {
      if (p && BACKUP_DIAS_OPCOES_.indexOf(Number(p.dias)) > -1) backupProps_().setProperty('BACKUP_DIAS', String(Number(p.dias)));
      else if (p && 'dias' in p) backupProps_().setProperty('BACKUP_DIAS', '30');
      if (p && p.ativo) backupLigar_(); else backupDesligar_();
      return backupStatus_();
    },
    'backup.baixar': function () {
      const ssId = backupProps_().getProperty('SHEET_ID') || Db.ss().getId();
      const r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ssId + '/export?format=xlsx',
        { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw new Error('Não foi possível exportar a planilha (código ' + r.getResponseCode() + ').');
      const q = backupAgora_();
      return { nome: backupEmpresa_() + ' ' + q.data + '.xlsx', base64: Utilities.base64Encode(r.getContent()) };
    }
  };
}
