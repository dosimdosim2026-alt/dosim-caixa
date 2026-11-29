'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const core = fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', 'js_core.html'), 'utf8');

describe('Botão voltar do celular navega dentro do app (History API)', () => {
  test('existe o controlador Nav com popstate, pushState e fila para não correr contra o history.back', () => {
    assert.match(core, /const Nav = \{/); assert.match(core, /addEventListener\('popstate'/); assert.match(core, /history\.pushState/); assert.match(core, /history\.back\(\)/);
  });
  test('telas (abas) empilham ao trocar e voltam pelo popstate sem empilhar de novo', () => {
    assert.match(core, /async go\(id, opt\)/); assert.match(core, /Nav\.push\(\{ tab: id \}\)/); assert.match(core, /\{ push: false \}/);
  });
  test('modais/folhas empilham um passo: voltar fecha a folha em vez de sair', () => {
    assert.match(core, /UI\._ovs/); assert.match(core, /Nav\.push\(\{ ov: 1 \}\)/); assert.match(core, /fromPop/);
  });
  test('alterações não salvas (leaveGuard) também seguram o botão voltar', () => {
    assert.match(core, /if \(!ok\) return false/); assert.match(core, /Nav\.stay\(/);
  });
});
