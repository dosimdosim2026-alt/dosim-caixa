'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');

describe('Salvar mais rápido: a tela não espera recargas em fila', () => {
  const lanc = lê('js_lancamentos.html');
  test('nenhuma recarga de lista é aguardada em sequência dentro do salvar', () => {
    assert.ok(!/Store\.(categorias|catalogo|contatos) = await API\.call/.test(lanc));
    assert.equal((lanc.match(/recarregar\(\{/g) || []).length, 2);
  });
  test('a folha fecha antes das recargas e a lista atualiza depois', () => {
    assert.match(lanc, /close\(\); UI\.toast\(`Venda salva[^;]*; recarga\.then\(\(\) => App\.refresh\(\)\)/);
  });
  test('recarregar roda em paralelo e engole falhas', () => {
    const c = lê('js_core.html'); assert.match(c, /Promise\.all\(Object\.keys\(rotas\)/); assert.match(c, /\.catch\(\(\) => \{\}\)/);
  });
});
