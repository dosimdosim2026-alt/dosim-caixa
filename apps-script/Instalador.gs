/**
 * MENU "DoSim" NA PLANILHA.
 *  • Definir PIN de acesso: grava o PIN (APP_PIN) sem mexer em "Propriedades do script". Sem PIN, quem tiver o link /exec vê os dados.
 *  • Endereço do aplicativo: mostra o link /exec da implantação.
 * O menu não expõe dados.
 */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('DoSim')
    .addItem('Definir PIN de acesso', 'definirPin')
    .addItem('Endereço do aplicativo', 'mostrarEndereco')
    .addToUi();
}

function enderecoApp_() {
  let url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  return url;
}

function mostrarEndereco() {
  const url = enderecoApp_();
  const msg = url
    ? 'Abra este endereço no navegador e, no celular, adicione à tela inicial:\n\n' + url + (/\/dev$/.test(url) ? '\n\nAtenção: este é o endereço de teste (/dev). Use o endereço /exec da implantação.' : '')
    : 'Ainda não há implantação como App da Web. No editor do Apps Script: Implantar → Nova implantação → App da Web (executar como você, acesso Qualquer pessoa).';
  SpreadsheetApp.getUi().alert('Endereço do aplicativo', msg, null);
}

/** PIN do app: só números, de 6 a 12 dígitos. Devolve '' se serve ou a mensagem do problema. */
function validarPin_(pin) {
  const p = String(pin == null ? '' : pin).trim();
  if (!/^\d+$/.test(p)) return 'Use apenas números, sem espaços ou letras.';
  if (p.length < 6) return 'O PIN precisa ter pelo menos 6 números.';
  if (p.length > 12) return 'O PIN pode ter no máximo 12 números.';
  if (/^(\d)\1+$/.test(p) || '01234567890123456789'.indexOf(p) > -1 || '98765432109876543210'.indexOf(p) > -1) return 'Evite PIN fácil de adivinhar (como 123456 ou 000000).';
  return '';
}

function definirPin() {
  const ui = SpreadsheetApp.getUi();
  const tem = !!PropertiesService.getScriptProperties().getProperty('APP_PIN');
  const r = ui.prompt('Definir PIN de acesso',
    (tem ? 'Já existe um PIN. Digitar outro substitui o atual.\n\n' : '') + 'Digite o PIN do aplicativo (6 a 12 números). Quem abrir o link vai precisar dele.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pin = String(r.getResponseText() || '').trim(), erro = validarPin_(pin);
  if (erro) { ui.alert('PIN não aceito', erro, null); return; }
  PropertiesService.getScriptProperties().setProperty('APP_PIN', pin);
  ui.alert('PIN definido', 'Pronto. Na próxima vez que abrir o aplicativo, ele vai pedir o PIN.\n\nGuarde o PIN em local seguro: ele não aparece em nenhuma tela depois.', null);
}
