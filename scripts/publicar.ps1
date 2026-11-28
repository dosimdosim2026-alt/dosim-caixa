<#
  Publica TUDO na ordem certa e para no primeiro erro:
    1) testes  2) Apps Script (envia + confere a versão no ar)  3) só então a PWA (git push -> GitHub Pages)
  Uso:   .\scripts\publicar.ps1 -Mensagem "Descrição da mudança"
#>
param([Parameter(Mandatory = $true)][string]$Mensagem)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

& "$PSScriptRoot\deploy.ps1" -Descricao $Mensagem
if ($LASTEXITCODE -ne 0) { Write-Host "`nPublicação interrompida: a PWA NÃO foi enviada." -ForegroundColor Red; exit 1 }

git add .
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { git commit -m $Mensagem; if ($LASTEXITCODE -ne 0) { Write-Host "git commit falhou." -ForegroundColor Red; exit 1 } }
git push
if ($LASTEXITCODE -ne 0) { Write-Host "git push falhou." -ForegroundColor Red; exit 1 }

Write-Host "`nPronto. Acompanhe a aba Actions do GitHub: a PWA só é publicada se o servidor e os testes estiverem corretos." -ForegroundColor Green
