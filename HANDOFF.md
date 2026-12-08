# Plataforma base (modelo) — Briefing de continuação

Este arquivo resume tudo que foi decidido na conversa do **DoSim** para que a nova conversa trate **apenas da plataforma base**, o modelo de divulgação para qualquer cliente. Os updates do DoSim continuam na conversa original.

## 1. Contexto
- **DoSim Gestão** é o app de um cliente (padaria) e deu origem à plataforma. **DoSim não é o nome da ferramenta.**
- A plataforma base é um fluxo de caixa e gestão financeira para pequenos negócios, feita pela **DevDias Tech Solutions** (Evaldo, iniciante em "vibe-coding").
- Arquitetura: backend em Google Apps Script com Google Sheets como banco, front em HTML/CSS/JS dentro de `apps-script/*.html`, PWA gerada por `npm run build` em `pwa/`, publicação com clasp e git via `scripts/publicar.ps1`, testes com `node tests/run.js`.
- Este pacote parte da **versão 1.17.1 do DoSim (623 testes passando); atualmente na 1.18.0 da plataforma (FluxPlus)**. É uma cópia independente: ao mexer aqui, o DoSim não muda.

## 2. Modelo de negócio
- Captar novos clientes com prints e artes de divulgação.
- A ferramenta permite **personalização** (nome, logo, cores já existem em Ajustes). Personalizações extras (funcionalidades sob medida) são **sob demanda, com valor à parte**.

## 3. Nome da plataforma (PENDENTE, a decidir)
Critérios que o Evaldo definiu: soar moderno para o empreendedor jovem e ser compreensível para todos os públicos; estilo **tech**; remeter a **gestão inteligente, porém simplificada, de fluxo de caixa**; vir da DevDias.
- **Descartados:** Caixeiro (soa antigo para o público jovem); Fluxia (já existe software com esse nome); Cashly (já existe app com esse nome); "Caixa Clara" e "Meu Caixa" (conflitos). Evitar a sigla "FC": no Brasil lembra "Football Club".
- **Ideias do Evaldo:** Simples Gestão, Fluxo Simples, Tech Gestão, Fluxo Tech, FC-Tech, FC-Solution. Avaliação: nomes descritivos são genéricos, fracos no INPI e "Simples" lembra o Simples Nacional. Recomendação: **marca inventada curta + descritivo** (por exemplo "Gestão financeira e fluxo de caixa") **+ "by DevDias Tech Solutions"**, com a inicial da marca como ícone.
- **Lista atual:** Simplux, Fluxio, Gestio, Fluxa, Simplo, Fluxtec, Saldia, Inout, Leme, Kaixa, Vetor, Sagaz, Flux One. Favoritos citados: Simplux, Fluxio, Saldia.
- **Não verificado:** registro no INPI, domínio .com.br e nome nas lojas de apps. Fazer antes de fechar.

## 4. Marcas "DoSim" a neutralizar no código
Arquivos com referência ao nome DoSim (fora dos testes): `apps-script/Backup.gs` (pasta "DoSim Backups"), `pwa/offline.html`, `pwa/sw.js`, `pwa/index.html`, `pwa/manifest.webmanifest`, `README.md`, `scripts/make-icons.py`, `scripts/pwa-template.html`, `package.json`. Testes que citam o nome: `sobre`, `splash`, `auth`, `backup`, `settings`.
Ideia: transformar o nome do produto em uma constante única, para cada cliente poder personalizar.

## 5. Ferramentas de divulgação (pasta `marketing/`)
- `Demo.gs`: gera uma **padaria fictícia** ("Doce Fornada", cerca de 6 meses, 1.024 lançamentos, 20 clientes, 9 fornecedores). Só para uma cópia DEMO, e só roda em planilha vazia.
- `rodar.js`: carrega o backend simulado com a demonstração. `prints.js`: tira as capturas (desktop 1440×900 e celular 412×892) em `marketing/prints/`. `artes2.js` (`NOME=...` troca o nome): gera 7 artes 1080×1350, uma por aba mais a de personalização. `arte.js`: gera 3 banners gerais.
- Para rodar: `node marketing/prints.js`, depois `NOME=SeuNome node marketing/artes2.js` (precisa do Playwright e do Chromium).
- Já existem as artes de exemplo com "Caixeiro" (provisório) em `marketing/prints/artes-caixeiro/`.

## 6. Como criar a cópia DEMO ao vivo (já feita uma vez para o DoSim)
Copiar a pasta sem `.git`, `.clasp.json` e `.deployment-id*`; `clasp create --type sheets --title "<Nome> DEMO" --rootDir apps-script`; `clasp push --force`; `clasp open-script`; em Implantar → App da Web (Executar como: eu, Acesso: Qualquer pessoa); no editor, colar `Demo.gs` e executar `demoGerar`.
**Atenção:** `apps-script/appsscript.json` deste pacote já vem com `"access": "ANYONE_ANONYMOUS"`. Nunca reaproveitar o `.clasp.json` nem o deployment do DoSim.

## 7. Regras do Evaldo (valem nesta conversa)
- Responder em **português**.
- **Edição cirúrgica** nos arquivos de código (ler o trecho, alterar só o necessário, sem reescrever o arquivo).
- Toda entrega vem com **zip + CHANGELOG.md + comando PowerShell**. Alertas e confirmações devem ser **internos** (toasts e modais), nunca `alert/confirm/prompt` do navegador.
- Toda mudança de UI precisa de versão **mobile e desktop projetadas separadamente** (desktop não é o celular esticado). Quando ele disser "me apresente", mostrar mockups antes de implementar.
- Convenções de teste: TDD, ids `REG-nnn`; versão em 4 lugares (`Version.gs`, `js_sobre.html`, `pwa/sw.js`, `package.json`) mais CHANGELOG em dois arquivos; rodar `npm run build` antes dos testes.

## 8. Pendências sugeridas
1. Escolher o nome (e conferir INPI e domínio).
2. Neutralizar a marca DoSim e criar a identidade visual (logo, ícone com a inicial, descritivo e "by DevDias Tech Solutions").
3. Refazer as artes com o nome final.
4. Corrigir o aperto do Painel no celular em "Vendido × recebido" quando os valores têm 5 dígitos (`R$ 20.435,87` e `R$ 5.339,00` quase se encostam em 390 px). Valeria também no DoSim (versão 1.17.2).
5. Página de apresentação (landing page) e material comercial.

## 9. Mensagem sugerida para abrir a nova conversa
> Esta conversa trata só da **plataforma base** da DevDias Tech Solutions (modelo para divulgar a qualquer cliente), derivada do DoSim. Anexo o zip e o `HANDOFF.md`. Leia o HANDOFF e siga as regras do Evaldo (português, edição cirúrgica, zip + CHANGELOG + PowerShell). Primeiro passo: [escolher o nome / neutralizar a marca DoSim / refazer as artes].
