'use strict';
/** O pipeline de publicação não pode permitir a PWA (tela nova) no ar com o servidor (Apps Script) desatualizado. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lê = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ordem = (txt, ...partes) => { let ult = -1; for (const p of partes) { const i = txt.indexOf(p, ult + 1); assert.ok(i > ult, `"${p}" ausente ou fora de ordem`); ult = i; } };

describe('GitHub Actions — só publica a PWA com tudo certo', () => {
  const ci = lê('.github/workflows/ci.yml');
  test('o deploy depende dos testes e só roda na main', () => { assert.match(ci, /needs: test/); assert.match(ci, /github\.ref == 'refs\/heads\/main'/); });
  test('confere o servidor ANTES de publicar o Pages e confere a PWA DEPOIS', () => {
    ordem(ci, 'node scripts/verify-server.js', 'actions/deploy-pages', 'sw.js?nc=');
  });
  test('o teste completo usa o segredo APP_PIN (opcional)', () => assert.match(ci, /APP_PIN: \$\{\{ secrets\.APP_PIN \}\}/));
});

describe('Scripts de publicação — ordem segura e parada no primeiro erro', () => {
  const deploy = lê('scripts/deploy.ps1'), publicar = lê('scripts/publicar.ps1');
  test('deploy.ps1: build → testes → clasp push → clasp deploy → conferência do servidor no ar', () => {
    ordem(deploy, 'npm run build', 'npm test', 'clasp push', 'clasp deploy', 'verify-server.js');
  });
  test('deploy.ps1 verifica o código de saída de cada etapa', () => {
    assert.ok((deploy.match(/\$LASTEXITCODE -ne 0/g) || []).length >= 5);
  });
  test('publicar.ps1: o Apps Script (deploy.ps1) vai ANTES do git push, e para se falhar', () => {
    ordem(publicar, 'deploy.ps1', '$LASTEXITCODE -ne 0', 'git push'); assert.match(publicar, /\$ErrorActionPreference = 'Stop'/);
  });
  test('o PIN guardado localmente não vai para o Git', () => assert.match(lê('.gitignore'), /^\.app-pin$/m));
});
