<#
  Publica o Apps Script com segurança: gera a PWA, roda os testes, envia, atualiza a implantação
  e CONFERE se o servidor publicado está na versão certa. Se algo falhar, para e avisa.
  Uso:   .\scripts\deploy.ps1                      (descrição automática)
         .\scripts\deploy.ps1 -Descricao "v7 ajustes"
  Na 1ª vez pede o ID da implantação (AKfycb...) e guarda em .deployment-id (ignorado pelo Git).
  Opcional: guarde o PIN em um arquivo .app-pin (ignorado pelo Git) para ativar o teste completo do servidor.
#>
param([string]$Descricao = ("v" + (Get-Date -Format "yyyyMMdd-HHmm")))
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Falhou($msg) { Write-Host "`n$msg" -ForegroundColor Red; exit 1 }

npm run build
if ($LASTEXITCODE -ne 0) { Falhou "O build da PWA falhou: nada foi publicado." }
npm test
if ($LASTEXITCODE -ne 0) { Falhou "Testes falharam: nada foi publicado." }

if (-not (Test-Path .deployment-id)) { Read-Host "Cole o ID da implantação (AKfycb...)" | Set-Content .deployment-id -NoNewline }
$id = (Get-Content .deployment-id -Raw).Trim()

clasp push --force
if ($LASTEXITCODE -ne 0) { Falhou "O clasp push falhou: o Apps Script NÃO foi atualizado." }
clasp deploy --deploymentId $id --description $Descricao
if ($LASTEXITCODE -ne 0) { Falhou "O clasp deploy falhou: o Apps Script NÃO foi atualizado." }

# Confere o que está NO AR (o Google leva alguns segundos para publicar: tenta várias vezes)
if (Test-Path .app-pin) { $env:APP_PIN = (Get-Content .app-pin -Raw).Trim() }
Write-Host "`nConferindo o servidor publicado..." -ForegroundColor Cyan
node scripts/verify-server.js --tentativas 10
if ($LASTEXITCODE -ne 0) { Falhou "O servidor publicado NÃO passou na conferência. NÃO envie a PWA (git push) até corrigir." }

Write-Host "`nApps Script publicado e conferido. Agora a PWA: git add . ; git commit -m `"...`" ; git push  (ou use .\scripts\publicar.ps1)" -ForegroundColor Green
