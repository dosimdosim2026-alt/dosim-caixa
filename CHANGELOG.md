# Histórico de mudanças

Regra: cada correção ou funcionalidade entra aqui **e** ganha teste (veja `TESTING.md`).
Correções citam o ID do teste de regressão (`REG-nnn`) em `tests/regression/regression.test.js`.

## [1.19.1] - 2026-12-21

### Menos campos repetidos no Controle MEI (REG-067)
Antes, ao lançar uma entrada com o controle MEI ligado, o formulário perguntava a **Categoria** e também "**Essa receita é de**" (comércio ou serviço), duas formas de dizer a mesma coisa. Agora cada informação é pedida uma vez só:
- **Tipo de receita vem da categoria.** Em **Categorias** (entradas) há o campo "No MEI, esta receita é de" (Comércio / indústria ou Serviço). A venda e o lançamento herdam esse valor e **não perguntam mais nada**.
- **Aprende sozinho.** Se a categoria ainda não tem tipo, o formulário pergunta **só naquela vez** e grava a resposta na categoria. Dali em diante, a categoria resolve. Escolher outro tipo num lançamento específico continua possível e não muda o padrão da categoria.
- **Nota fiscal sem repetição:** "Emitiu nota fiscal?" já vem em **Não**; o campo do número só aparece quando a resposta é **Sim**. Se o número for digitado, vale como emitida. Nas **saídas** fica só o "Número da nota fiscal de compra (opcional)".
- **Saídas:** saiu o campo "Natureza da compra", que nenhum relatório usava.
- Sem "Selecione…" extra quando não há o que escolher: venda de categoria já definida mostra apenas "Emitiu nota fiscal?".
- Impacto: lançamentos antigos e o RMRB não mudam (o tipo continua gravado em cada lançamento). `categorias` ganha a coluna `mei_natureza`, acrescentada sozinha às planilhas existentes. Com o controle MEI desligado, nada muda. `minServidor` passou para 1.19.1: publique o Apps Script **e** a PWA.

## [1.19.0] - 2026-12-16

### Melhorias da plataforma base (1.26 a 1.30) trazidas para o DoSim
A numeração `REG-060` a `REG-066` vem da base. O **Quadro** da base (1.29) foi criado e removido dentro do mesmo período, por isso não existe aqui. Servidor e tela mudam juntos: `minServidor` passou para 1.19.0, publique o Apps Script **e** a PWA.

- **Relatórios (novo, `REG-061`, `REG-062`, `REG-065`):** tela em Operação, depois do Extrato. Período por Mês, Ano ou Intervalo, comparação com o período anterior e **Exportar** (imprimir/PDF, CSV, copiar tabela). Resultado (saldo, entradas, saídas, ticket médio, gráfico de entradas × saídas por mês **com eixo e valores**, ranking de categorias), Categorias (% e variação), A receber / pagar (com idade da dívida e atalho para o Extrato) e **MEI · RMRB**. Regime de caixa: só o que está pago, na data do pagamento. Rotas novas: `relatorios.resultado` e `relatorios.mei`. Quando uma tela falha ao abrir, aparece uma mensagem amigável com **Tentar de novo**.
- **Controle MEI (`REG-060`, `REG-062`):** em Ajustes, liga/desliga (**vem desligado**) e limite anual de faturamento (vem vazio; confira o teto vigente com a Receita ou o contador). Ligado, as entradas ganham **Tipo de receita** e **Emitiu nota fiscal?** (com número opcional) e as saídas ganham **Natureza da compra** e **número da nota**. Com o controle desligado, o lançamento fica como era. Colunas novas na aba de lançamentos (`natureza`, `nf`, `nf_numero`) entram sozinhas nas planilhas existentes.
- **Nada vem marcado por padrão (`REG-060`):** Entrada/Saída, categoria, forma de pagamento/recebimento (lançamento, venda, baixa e baixa em lote do Extrato) e número de parcelas começam em "Selecione…", e salvar exige a escolha. Lançamentos antigos sem forma continuam editáveis.
- **Agrupar por em Lançamentos (`REG-066`):** Data (padrão), Cliente, Produto, Status ou Categoria, com quantidade e total por grupo. Por Status a ordem é fixa (Vencidos, Vencem em 7 dias, A vencer, Pagos/recebidos).
- **Celular, aba "Mais" (`REG-063`):** passou a ser uma tela de atalhos em grade, com Cadastros (Catálogo, Contatos, Categorias) e Análise (Relatórios), cada um com a seta **‹ Mais** para voltar. No computador nada muda.

## [1.18.0] - 2026-12-14

### Melhorias da plataforma base (1.18 a 1.25) trazidas para o DoSim
A plataforma base evoluiu em paralelo. Esta versão traz para o DoSim tudo o que era melhoria de uso e visual. **Ficou de fora de propósito:** chave de ativação, marca FluxPlus, remoção da PWA e o assistente de instalação. O DoSim segue com a marca DoSim, a PWA no GitHub Pages e sem licença. A numeração `REG-049` a `REG-059` vem da base (o DoSim estava em `REG-042`).

- **Extrato (novo, `REG-057`, `REG-058`, `REG-059`):** tela própria em Operação e aba no celular. Visão geral **A receber / A pagar** com período (Tudo, Mês com setas, Intervalo) e 4 indicadores (Total a receber com a barra de idade da dívida, Vencido, A vencer, Recebido no período). Lista **Quem deve** com busca, do maior saldo para o menor; cliente cadastrado e nome digitado igual somam juntos; lançamentos sem cliente aparecem como "Sem nome". **Extrato do cliente** (lado a lado no computador; lista e depois extrato no celular): WhatsApp, Copiar e PDF; filtros Em aberto / Vencidas / A vencer / Pagas; ordenar por vencimento ou valor; seleção de contas, **Cobrar só a selecionada** e **Marcar como recebido/pago em lote** (janela interna, com data e forma). Menções de outra pessoa ("amiga do fulano") ficam fora do total, com aviso e **Revisar**. Em Contatos, cliente ganhou o botão **Ver extrato**. Rotas novas: `extrato.visao`, `extrato.receber`, `extrato.gerar`.
- **Painel premium (`REG-051`, `REG-053`):** título com subtítulo e Dia | Mês | Ano na mesma linha no desktop, cartões mais suaves, KPIs com ícone e centavos mais leves, **variação sobre o período anterior** (▲/▼ com %, só com base real; saída que sobe fica em vermelho), **minigráfico** no Saldo, ranking de produtos em "Vendido × recebido" e estados vazios com ação. `dashboard.summary` devolve `anterior`.
- **Celular:** valores de 5 dígitos não estouram mais a legenda de "Vendido × recebido" no Painel; botão flutuante e aba ativa refinados.
- **Barra lateral (`REG-049`, `REG-050`, `REG-054`, `REG-056`):** seções (Operação, Cadastros, Sistema), "Novo lançamento" em pílula no topo, logo da empresa maior, subtítulo editável abaixo do nome, item ativo discreto, tema claro/escuro por botão só com ícone (grava nos Ajustes). Densidade compacta até 1400 px (notebook) para o menu caber sem cortar o rodapé.
- **Tipografia e ícones:** fonte **Geist** e um único conjunto de ícones (Tabler, traço 1,75) em todo o app.
- **Atalho de teclado N** abre o novo lançamento (ignorado ao digitar, com Ctrl/⌘/Alt ou com janela aberta). Sobre ganhou o card "Atalhos de teclado" (escondido no celular) (`REG-052`).
- **Menu DoSim na planilha (`REG-055`):** **Definir PIN de acesso** (6 a 12 números, recusa letras e PIN óbvio, nunca repete o PIN na tela) e **Endereço do aplicativo**. Antes o PIN só podia ser definido em "Propriedades do script".
- **Ajustes:** o campo "Slogan" passou a se chamar **Subtítulo (abaixo do nome, na barra lateral e na abertura)**.
- Abertura (splash): ganhou variante escura quando o tema é escuro; segue com a identidade DoSim e "by DevDias Tech Solutions".
- Servidor e tela mudam juntos (`minServidor` continua 1.14.0). Publique o Apps Script **e** a PWA.

## [1.17.1] - 2026-12-04

### Lançamentos (desktop) — pílula também para a Situação
- O filtro **Situação** do cabeçalho (e os chips Em aberto/Concluídas) agora gera a pílula removível acima da tabela, como Categoria e Forma. As pílulas dizem a coluna: "Situação: Em aberto", "Categoria: Produtos", "Forma: Pix". "Limpar filtros" limpa todas, inclusive a situação.
- Testes: REG-042. Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.17.0] - 2026-12-04

### Lançamentos no desktop — tabela refinada com filtros no cabeçalho
- **Cabeçalho fixo** na rolagem vertical e **barra de total fixa** no rodapé da tabela: "Total do período" ou **"Total filtrado"** (Recebido, Pago e Saldo realizado do que está na tela, com o que ainda está em aberto na linha de baixo). Respeita busca, chips e filtros de coluna.
- **Filtros direto no cabeçalho:** Categoria e Forma (várias opções marcáveis, com contagem) e Situação (Todas / Em aberto / Concluídas). O filtro vale junto com a busca e os chips; os ativos aparecem como chips removíveis acima da tabela, com "Limpar filtros". Painel interno (Esc ou clique fora fecha).
- **Nova organização das linhas:** o nome ocupa toda a largura (sem abreviar à toa) e, embaixo, a linha de apoio mostra o cliente/fornecedor ou "Venda #n · produtos". A coluna Cliente/Fornecedor saiu (o cliente já está no nome). Situação em etiqueta colorida com linha de apoio ("Venceu 01/12", "em 02/12"). Linhas mais altas e arejadas.
- **Corrigido:** a faixa branca abaixo de cada data (uma margem do celular vazava para o desktop).
- Celular não muda. Testes: REG-040 e REG-041. Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.16.5] - 2026-12-04

### Ajustes — botões do Backup
- Rótulos curtos, no padrão de apps profissionais: **"Backup agora"** e **"Baixar .xlsx"**. Não quebram mais em várias linhas (antes o texto era cortado no celular e não cabia no desktop).
- Os dois botões ficam do mesmo tamanho, lado a lado; só empilham em telas muito estreitas (< 360 px).
- Testes: REG-039. Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.16.4] - 2026-12-04

### Lançamentos — número grande só com o que já aconteceu
- **"Tudo" agora mostra o saldo REALIZADO:** o número grande é **Recebido − Pago** (só o que efetivamente entrou e saiu no período). Contas ainda em aberto **não entram mais** na soma, o que gerava confusão (ex.: R$ 650 a pagar contando como saída). Os cartões Recebido / Pago trazem logo abaixo o que falta: "+ R$ 259,00 a receber" / "+ R$ 650,00 a pagar". O filtro "Em aberto" segue mostrando A receber − A pagar.
- **Subtotal de cada dia** na lista também conta só o realizado; dia que tem apenas contas em aberto mostra "em aberto" em vez de somar.
- **Abastecimento:** o ícone da gota (que ficava cortado embaixo) virou uma **bomba de combustível**, inteira dentro do quadro.
- Testes: `resumo-lancamentos.test.js` atualizado (REG-038) e `vendido-recebido.test.js` (REG-037). Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.16.3] - 2026-12-04

### Painel — cartão "Vendido × recebido"
- **Uma linha só:** Vendido | Recebido | A receber em três colunas, separadas por filete vertical degradê; os valores não quebram mais (acaba o "A receber" caindo para a linha de baixo).
- **Percentual dentro da barra** (barra mais grossa, em formato de pílula); no desktop a barra e os valores são maiores.
- **Legenda enxuta:** o texto longo virou o ícone ⓘ no canto inferior direito — no desktop aparece ao passar o mouse; no celular, ao tocar (toque fora fecha).
- Testes: `tests/static/vendido-recebido.test.js` (REG-036). Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.16.2] - 2026-12-04

### Correções na etiqueta e na linha dos cartões
- **Lançamento com data futura** (parcelas de 10/12, 10/01/27…) não mostra mais "A pagar · hoje": a etiqueta fica só "A pagar" até a data chegar.
- **Sem duplicidade:** os dias de espera aparecem **só na etiqueta** ("A receber · 2 dias"). A linha pequena mostra apenas a data de vencimento ("Venceu 01/12" / "Vence 10/12"), sem repetir "há 2 dias".
- Testes: `tests/frontend/cartao-leitura.test.js`. Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.16.1] - 2026-12-03

### Cartões de Lançamentos mais limpos + modo leitura
- **Tocar no lançamento abre o detalhe em modo leitura** (valor, situação, produtos da venda, categoria, cliente/fornecedor, **forma de pagamento**, datas). O **lápis** no canto (no desktop aparece "Editar") abre o formulário. Vale também para os itens do Painel.
- **Cartão sem forma de pagamento** (ela fica só no detalhe). Pago mostra só a data ("em 01/12"), sem repetir o que a etiqueta já diz.
- **Etiqueta "A receber · N dias"** (ou "A pagar · N dias"): N = dias esperando desde a data da venda; "hoje" e "1 dia" tratados. Fica **vermelha** quando o vencimento já passou, sem escrever "vencido".
- **"Venda #n" na linha pequena** (antes virava um chip espremido); o nome trunca com reticências. A lista de produtos ocupa a largura do cartão, alinhando os valores. Mais respiro entre a etiqueta e o valor.
- Testes: `tests/frontend/cartao-leitura.test.js` (REG-033, REG-034, REG-035). Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.16.0] - 2026-12-03

### Refinamento visual dos cards
- **Etiqueta dobrada na borda superior (celular):** a situação de cada lançamento ("A pagar", "A receber", "Recebido") agora é uma aba que passa por cima da borda superior do cartão, com a dobra escura na ponta esquerda e sombra na direita. Acaba o corte da pílula na linha; o nome ganha toda a largura. No desktop a tabela segue com a coluna Situação.
- **Painel — navegador único (opção A):** o cabeçalho traz "‹ Nov 2026 ▾ ›" (setas navegam; o meio abre atalhos e intervalo) e abaixo **Dia | Mês | Ano** em segmento de largura total. Saíram a linha repetida "Novembro de 2026" e as setas soltas que embolavam o conteúdo.
- Testes: `tests/static/tag-dobrada-painel-nav.test.js` (REG-032). Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.15.0] - 2026-12-03

### Novo
- **Esqueleto de carregamento:** ao abrir/atualizar uma tela, no lugar de "Carregando…" aparecem blocos com o formato final (shimmer suave). O conteúdo entra antes do esqueleto e ele some ao terminar (ou ao falhar). Respeita "reduzir movimento" do aparelho.
- **Saldo do mês “conta”:** só o número do cartão *Saldo do mês* (Painel) anima de zero até o valor (0,8 s); termina sempre no valor exato.
- Testes: `tests/static/skeleton-contagem.test.js` (REG-031). Só o app (PWA) muda; servidor igual (`minServidor` 1.14.0).

## [1.14.1] - 2026-12-02

### Corrigido — resumo de Lançamentos (acabamento Premium)
- **Abastecimento agora é um cartão próprio**, do mesmo tamanho dos demais (antes ficava dentro do cartão de entregas e o deixava mais alto). Desktop: faixa de 5 cartões alinhados; celular: dois cartões lado a lado (Taxas de entrega | Abastecimento).
- Textos mais curtos (“Taxas de entrega · 3 entregas”, “Abastecimento · taxas cobrem 30%”) para nunca estourar o cartão; cores de positivo/negativo corrigidas (variáveis do tema).
- Só o app (PWA) muda; servidor igual ao 1.14.0.

## [1.14.0] - 2026-12-02

### Novo — Backup (manual e automático) em Ajustes
- **Fazer backup agora:** copia a planilha (o banco de dados) para a pasta **"DoSim Backups"** no seu Drive, com data, hora e tipo no nome.
- **Backup automático diário** (madrugada, ~3h), ligado/desligado em Ajustes. Escolha quantos dias guardar: 7, 14, **30 (padrão)**, 60 ou 90. Além disso fica o **último backup de cada mês por 12 meses**; manuais: os 10 mais recentes. O excedente vai para a lixeira do Drive.
- **Baixar planilha (.xlsx)** para guardar fora do Google.
- O cartão mostra o último backup (ou a falha, com o motivo), a lista dos mais recentes com link para abrir, a pasta no Drive e **"Como restaurar"**.
- Servidor: `Backup.gs` (rotas `backup.status`, `backup.agora`, `backup.auto`, `backup.baixar`; funções `backupDiario` e `backupAutorizar`). **Servidor e app andam juntos: `minServidor` 1.14.0.**
- **Autorização (uma vez):** depois de publicar, abra o editor do Apps Script, escolha a função `backupAutorizar` e clique em Executar para autorizar o acesso ao Drive.
- Testes: `tests/backend/backup.test.js`, `tests/static/backup-front.test.js` (REG-030).

### Novo — Entregas × Abastecimento
- O cartão **Entregas no período** passa a mostrar, quando existe a categoria **"Abastecimento"**, o gasto com ela no período e a diferença *taxas − abastecimento*. Vale para o período inteiro, mesmo com filtro de Entradas/Saídas (REG-029).

### Desktop — demais abas (REG-028)
- As abas "Catálogo/Contatos/Categorias" do celular não aparecem mais no desktop (a barra lateral já tem).
- Catálogo, Contatos e Categorias listam em **2 colunas**; **Ajustes** em 2 colunas, com campos de cor sem esticar. Categorias usa o cabeçalho compacto.

## [1.13.1] - 2026-12-02

### Novo — Lançamentos com visual próprio para desktop e resumo sem ambiguidade
- **Desktop (≥ 900 px):** a lista vira **tabela** (Descrição, Categoria, Cliente/Fornecedor, Forma, Situação, Valor) com cabeçalho e faixas por dia, e o resumo vira uma **faixa de 4 cartões**. O celular continua com cartões compactos (não é mais o celular esticado).
- **Resumo que diz exatamente o que soma**, conforme o filtro: *Resultado do período* (Entradas − Saídas) · *Saldo em aberto* (A receber − A pagar) · *Saldo realizado* (Recebido − Pago); com busca: *Total filtrado*; com Entregas: *Total de entregas*. Cada cartão mostra a fórmula e a quantidade de lançamentos (venda com vários produtos conta 1).
- **Cartão Entregas no período:** quantidade e **valor acumulado das taxas de entrega** no período em exibição (não muda com o filtro), para confrontar com o gasto de abastecimento.
- Testes: `tests/frontend/resumo-lancamentos.test.js` (REG-026) e `tests/static/desktop-lancamentos.test.js` (REG-027).
- Só o app (PWA) muda; `minServidor` segue 1.12.0.

## [1.13.0] - 2026-12-01

### Novo — layout compacto no celular (Opção 2) e período em todas as telas
- **Cabeçalho de uma linha:** título + **lupa (ícone SVG)** + **pílula de período** ("Nov 2026 ▾"). Substitui o título com subtítulo, a barra do mês e a linha inteira de busca.
- **Busca sempre à mão:** Lançamentos, Catálogo e Contatos têm a lupa no cabeçalho (toque abre o campo; com texto digitado ele fica aberto). No **desktop** o campo de busca fica sempre visível.
- **Período funcionando e visível:** a pílula abre a janela com atalhos (Hoje, Ontem, 7 e 30 dias, Este mês, Mês passado, Este ano), **escolha de mês** e De/Até. Vale para Painel e Lançamentos.
- **Lançamentos:** cartão de **saldo do período** em destaque (entradas e saídas) e **chips numa linha só que rola** (Tudo · Entradas · Saídas | A receber · Recebidas | Entregas). Tocar de novo na situação ativa desliga o filtro. Lista mais densa.
- **Painel:** Dia/Mês/Ano e ‹ › numa linha só; sem subtítulo.
- Testes: `tests/static/layout-compacto.test.js` (REG-024).

### Correções
- **Clique fora, X ou Voltar com algo digitado agora pergunta "Sair sem salvar?"** (Continuar editando / Descartar), evitando perder o que já foi lançado. Sem alterações, fecha direto. Teste: `tests/static/sair-sem-salvar.test.js` (REG-025).
- Só o app (PWA) muda; o Apps Script segue igual (`minServidor` 1.12.0).

## [1.12.2] - 2026-12-01

### Correções
- **Ajustes › Lançamentos:** as opções "Nunca / Se pendente / Sempre" ficam em **uma linha só** no celular (fonte 13 px, sem quebra).
- **Excluir categoria em uso (não era bug):** a categoria "Taxa de entrega" só tinha lançamentos **ligados a vendas**, que aparecem **dentro do cartão da venda** e não como linha própria — por isso a exclusão era recusada mesmo sem lançamentos avulsos. Agora, em vez de só recusar, a tela **"Não dá para excluir ainda"** mostra **exatamente onde** a categoria é usada: quantidade, os 15 registros mais recentes (data, descrição, cliente, valor, e se é taxa de entrega de uma venda #n), os itens do catálogo, e atalhos **Ver lançamentos**, **Ver catálogo** e **Marcar como inativa**. A mensagem do servidor também traz a contagem. Para liberar a "Taxa de entrega": abra cada venda listada e desmarque "Será entregue" (ou apenas deixe a categoria como está: ela é recriada sozinha sempre que uma venda tem entrega).
- Servidor: nova rota `categorias.uso` (publique o Apps Script também; `minServidor` segue 1.12.0). Testes: `tests/backend/categoria-uso.test.js`, `tests/static/config-uso-categoria.test.js`.

## [1.12.1] - 2026-12-01

### Desempenho
- **Salvar bem mais rápido.** Cada acesso à planilha custa de 100 a 400 ms no Apps Script, e o servidor abria a planilha e relia as abas várias vezes a cada gravação. Agora a planilha, as abas e as leituras são reaproveitadas **durante a requisição** (e descartadas a cada gravação, então os dados continuam sempre corretos). Medido nos testes: salvar uma venda de 3 produtos com entrega foi de **98 para 31 acessos** (planilha aberta 23 vezes → 1); salvar um lançamento simples foi de 21 para 13.
- **Tela libera mais cedo:** depois de salvar, a recarga de categorias, catálogo e contatos (quando muda algo) roda **em paralelo** e **depois** de fechar a folha, em vez de uma ida ao servidor por vez antes de fechar.
- Só o servidor e a tela mudam; sem mudança de dados ou de `minServidor` (segue 1.12.0). Testes: `tests/backend/desempenho.test.js`, `tests/static/desempenho-front.test.js`.
- O que continua dependendo do Google: a primeira chamada depois de um tempo parado ("partida a frio") ainda leva alguns segundos.

## [1.12.0] - 2026-12-01

### Novidades
- **Nova venda — busca de produto enquanto digita:** em cada linha de produto há um campo de busca com sugestões filtradas na hora (sem acento e sem diferenciar maiúscula; quem começa com o texto aparece primeiro). Funciona com centenas de produtos, sem lista rolável gigante. Ao tocar numa sugestão, preenche nome e preço e vai para a quantidade. Se o texto não existe no catálogo, é usado como produto novo (com a pergunta de salvar no catálogo).
- **Painel — "Vendido × recebido":** barra com o total **vendido** no período (recebido + a receber), quanto já foi **recebido** (valor e %) e o **a receber**. É pela **data da venda**, então mostra o quanto do que foi vendido já virou dinheiro, mesmo que o recebimento caia em outro mês. As Entradas/Saídas e o gráfico em linhas continuam em regime de caixa.

### Correções
- **Pendências por contato (celular):** nome comprido empurrava o valor para fora do cartão. Agora o nome quebra em mais de uma linha e o valor fica sempre visível.
- **Nova venda:** a categoria "Taxa de entrega" (automática) não aparece mais como opção de categoria dos produtos.
- Servidor: `dashboard.summary` devolve `vendas` (`minServidor` = 1.12.0: publique o Apps Script antes do app; o `publicar.ps1` já faz nessa ordem). Testes: `tests/backend/vendido-recebido.test.js`, `tests/static/busca-produto-e-pend.test.js`, `tests/frontend/venda.test.js`.

## [1.11.0] - 2026-11-30

### Novidades
- **Venda com vários produtos (combo):** ao tocar em **Entrada** em um lançamento novo, abre **"Nova venda"** com a lista de produtos. Cada produto tem **item, quantidade e valor unitário**; o total da venda soma tudo (mais a taxa de entrega, que é cobrada **uma vez só** por venda). Cada produto é gravado como **um lançamento separado** na base, todos ligados ao mesmo **ID de venda** (`pedido_id`) e ao número da venda (`Venda #0001`), o que permite filtrar um produto só do combo.
- **Lista:** a venda aparece como **um cartão** (cliente, nº da venda, produtos com quantidade e valor, taxa de entrega). Ao **buscar um produto** (ou o nº da venda, ex.: `#42`) a lista mostra o item sozinho, com cliente e nº da venda, e o total filtrado mostra as **unidades**. Tocar abre a venda inteira para editar (incluir/tirar produto, mudar quantidade).
- **Dar baixa** em um produto quita a **venda inteira** (produtos e taxa); **excluir a venda** remove todos os produtos e a taxa.
- **Quantidade por produto** (aceita decimais, ex.: 0,5 kg) e **ranking dos produtos mais vendidos** no Painel (dia, mês ou ano; pela data da venda; por unidades, com o valor). Vendas antigas, sem quantidade, contam 1 unidade.
- Parcelar uma venda continua pelo botão **Parcelar** (lançamento simples). Saídas seguem no formulário de sempre.
- Servidor: novas colunas `quantidade`, `valor_unit`, `pedido_id`, `pedido_num` (criadas automaticamente), rotas `lancamentos.save_pedido` e `lancamentos.remove_pedido`, e `ranking` no `dashboard.summary`. `minServidor` = 1.11.0: **publique o Apps Script antes do app** (o `publicar.ps1` já faz nessa ordem).
- Limites desta versão: o contas a pagar/receber do Painel ainda lista cada produto da venda em linha própria (a baixa quita a venda toda); venda com vários produtos não é parcelada.
- Testes: `tests/backend/pedido.test.js`, `tests/frontend/venda.test.js`, contrato em `tests/static/contract.test.js`.

## [1.10.0] - 2026-11-30

### Novidades
- **Situação obrigatória:** ao criar um lançamento, **Recebido/A receber** (ou **Pago/A pagar**) vem **sem nenhuma opção marcada**. Salvar sem escolher mostra o aviso "Selecione se está …" e destaca o seletor em vermelho. Parcelado continua automaticamente "em aberto". Ao editar, a situação que já estava salva é mantida.
- **Lista pela data da venda:** na tela Lançamentos, o mês, a ordem e os grupos por dia seguem a **data da venda/compra**, não o vencimento. Venda de 30/11 com vencimento em 04/12 aparece em **30/11**. O vencimento continua visível no cartão ("Vence em…") e nas contas a pagar/receber do Painel. O campo agora se chama **Data da venda** (entrada) / **Data da compra** (saída).
- O Painel (fechamento) continua em **regime de caixa** (pago = data do pagamento; em aberto = vencimento), como antes.
- Só o app muda para o usuário; o servidor ganhou o parâmetro `por: 'venda'` em `lancamentos.list` (`minServidor` passou a 1.10.0: **publique o Apps Script antes do app**, o `publicar.ps1` já faz nessa ordem). Testes: `tests/backend/lista-por-venda.test.js`, `tests/static/situacao-obrigatoria.test.js`.

## [1.9.0] - 2026-11-29

### Novidades
- **Painel — gráfico em linhas:** entradas (verde) e saídas (vermelho) viram linhas com um ponto por período. Os valores ficam **na horizontal, centralizados no ponto**: o maior do período fica acima e o menor abaixo, então nenhum valor fica escondido atrás de outro e o "R$" não é mais cortado. Em telas estreitas o formato encurta sozinho (sem centavos; depois "R$ 21,2k") para não encostar nos vizinhos. No modo Ano os valores seguem na tabela.
- **Lançamentos — filtro Entregas só com a taxa:** cartão, "Total de entregas" e subtotal por dia mostram **apenas o valor cobrado de entrega** (não mais venda + taxa). Ao tocar, abre a venda original para editar.
- **Salvar com feedback de verdade:** o botão mostra um **spinner + "Salvando…"** (ou "Excluindo…"), a tela de edição fica travada contra toque duplo e, ao terminar, aparece o aviso de sucesso.

### Correções
- **REG-023 — celular: arrastar espremia o cabeçalho e a barra inferior.** Agora o documento não rola: cabeçalho e barra inferior ficam parados e só a área de conteúdo rola (sem "efeito elástico" que colava o conteúdo na margem). Trocar de aba volta ao topo. Ajuste no Android: o app usa a janela visível (`position:fixed; inset:0`) em vez de `vh/dvh`, que deixava a barra inferior cortada/enterrada sob a barra do sistema.
- **Botão voltar do celular navega dentro do app:** com uma folha aberta (lançamento, confirmação, Sobre…), voltar a **fecha**; sem folha, volta à **tela anterior** (ex.: Lançamentos → Painel). Só na primeira tela o voltar sai do app. Se houver edição não salva, o aviso interno continua aparecendo. Testes: `tests/static/voltar-nativo.test.js`.
- **Zoom de pinça travado no celular** (`maximum-scale=1, user-scalable=no` + `touch-action: pan-x pan-y`): evita ampliar a tela sem querer e desalinhar o layout.
- Só a tela mudou: servidor segue compatível com o 1.7.0 (`minServidor`), mas publique o Apps Script também para a versão ficar igual nos dois lados.
- Testes: `tests/frontend/chart.test.js`, `tests/frontend/fechamento.test.js`, `tests/frontend/lancamentos-ui.test.js`, `tests/static/mobile-scroll-busy.test.js`.

## [1.8.0] - 2026-11-29

### Novidades
- **Lançamentos — Total filtrado e subtotal por dia:** logo acima da lista aparece o **total do que está filtrado** (Entradas, Saídas e Saldo; só o que cabe quando a aba é Entradas ou Saídas), com a quantidade de lançamentos, e a lista é separada por **dia** com o subtotal de cada um (dia do pagamento nos realizados; vencimento nos em aberto). Muda junto com abas, chips, busca e o filtro "Entregas". A taxa de entrega entra no total da venda. Acabou a calculadora.
- Só a tela mudou: o servidor segue compatível com o 1.7.0 (`minServidor`), mas publique o Apps Script também para a versão ficar igual nos dois lados.
- Testes: `tests/frontend/lancamentos-ui.test.js` (totais em centavos, grupos por dia, tela).

## [1.7.0] - 2026-11-29

### Novidades
- **Taxa de entrega vinculada à venda:** a taxa continua sendo uma linha própria (categoria "Taxa de entrega", para relatórios), mas agora é **ligada à venda** (coluna nova `venda_id`, criada sozinha na planilha) e aparece **dentro do mesmo card da venda**, em Lançamentos e no Painel (contas a receber), com o total (venda + entrega).
- A taxa **acompanha a venda**: dar baixa na venda dá baixa na taxa; editar a venda sincroniza situação, datas, forma e cliente; excluir a venda exclui a taxa. Ao **editar** a venda dá para mudar o valor da taxa, incluir (se não havia) ou remover (desmarcando o checkbox).
- **Busca e filtro em Lançamentos:** campo de busca (cliente, item, categoria, forma; sem acento nem caixa) e botão **Entregas N**, que mostra só as vendas com entrega. Buscar "taxa" também acha essas vendas.
- A taxa continua não valendo para saída nem venda parcelada. Taxas lançadas na 1.6.x (sem vínculo) continuam aparecendo como linhas separadas; para vinculá-las, exclua a taxa antiga e marque a entrega na venda.

### Interface
- **Nomes dos botões de situação, por tipo** (padrão de apps financeiros): entrada = **Recebido / A receber**; saída = **Pago / A pagar**. Nos filtros: **A receber / Recebidas**, **A pagar / Pagas**, e **Em aberto / Concluídas** quando o tipo é "Tudo". O selo do card também usa o termo certo (antes: "Pendente"/"Realizado").
- Exige servidor 1.7.0 (`minServidor`): publique o Apps Script antes da PWA.
- Testes: `tests/backend/entrega.test.js`, `tests/frontend/lancamentos-ui.test.js`, `tests/static/lancamentos-ui.test.js`.

## [1.6.1] - 2026-11-28

### Correções
- REG-022 — a tela de abertura (splash) sumia assim que os dados iniciais chegavam, antes de o Painel terminar de carregar, e aparecia um "Carregando…" em branco entre as duas telas. Agora a splash só sai quando a primeira tela está pronta (continua com o limite de 6 s para nunca ficar presa). Não muda o servidor: segue compatível com o Apps Script 1.6.0.

## [1.6.0] - 2026-11-28

### Novidades
- **Nome do app: "DoSim Gestão"** (manifesto da PWA, título da página e tela de abertura).
- **Tela de abertura (splash):** ao abrir, mostra a logo, o nome e o **slogan** da empresa, com barra de carregamento e a assinatura "by DevDias Tech Solutions"; some sozinha quando o app termina de carregar (mínimo ~0,9 s, máximo 6 s, nunca fica presa; sai da frente se pedir o PIN). Na primeira abertura mostra só a barra; depois guarda a marca no aparelho (`cx-brand`) e já abre com ela.
- **Ajustes › Identidade:** novo campo **Slogan** (usado na tela de abertura). Para ver o nome novo, mude o "Nome da empresa" em Ajustes para **DoSim Gestão**.
- Exige servidor 1.6.0 (`minServidor`): o slogan é uma opção nova do servidor. Publique o Apps Script antes da PWA.
- Testes: `tests/frontend/splash.test.js`, `tests/static/splash.test.js`, `tests/backend/settings.test.js`.

## [1.5.0] - 2026-11-28

### Novidades
- **Taxa de entrega:** ao lançar uma venda (entrada) nova, o checkbox **"Será entregue (cobrar taxa de entrega)"** abre o campo do valor da taxa. A taxa é gravada como **outro lançamento**, na categoria **"Taxa de entrega"** (criada sozinha na primeira vez), com a mesma data, forma, cliente e situação (pendente/pago) da venda. Assim o painel e os lançamentos mostram o total de entregas separado das vendas. Não vale para saída, edição nem venda parcelada (o servidor recusa).

### Interface
- **Lançamentos — filtros reorganizados:** o tipo virou **abas** (Tudo · Entradas · Saídas) e a situação virou **chips com contagem** (Todas · Pendentes · Realizadas). Acabaram as duas barras iguais "Todos/Todas" uma sobre a outra.
- **Painel — contas a pagar/receber:** o **nome do cliente/fornecedor aparece inteiro**, em linha própria e em destaque (sem "…"); o produto vem abaixo e pode quebrar de linha. Fica fácil dar baixa na pessoa e no item certos sem abrir o card.
- **Publique o Apps Script antes da PWA:** a tela 1.5.0 exige o servidor 1.5.0 (`minServidor`), senão a taxa de entrega seria ignorada em silêncio; com servidor antigo aparece "Atualização necessária".
- Testes: `tests/backend/entrega.test.js` e `tests/static/lancamentos-ui.test.js`.

## [1.4.1] - 2026-11-28

### Interface
- **"Sobre o aplicativo" saiu do cabeçalho do celular** (o ícone ⓘ ficava mal posicionado ao lado do slogan) e foi para o fim de **Ajustes**, com a versão ao lado, como nos apps profissionais. No computador continua "Sobre o app" na barra lateral. Teste: `tests/static/sobre-local.test.js`.
- Nenhuma mudança nas regras do servidor: continua compatível com o Apps Script 1.4.0 (`minServidor`), mas publique o Apps Script também para a versão ficar igual nos dois lados.

## [1.4.0] - 2026-11-23

### Publicação segura (não vai ao ar com erro)
- **Trava no GitHub Actions:** antes de publicar a PWA, o pipeline confere o Apps Script no ar (`scripts/verify-server.js`): a versão precisa ser a do projeto. Com o segredo `APP_PIN` no GitHub, faz também um teste completo (bootstrap, lançamentos e painel dia/mês/ano). Depois de publicar, confere se a PWA no ar está na versão certa. Se algo falhar, o Pages **não** é atualizado.
- **`.\scripts\deploy.ps1`** agora confere, no final, o servidor publicado e avisa para NÃO enviar a PWA se falhar. **`.\scripts\publicar.ps1`** faz tudo na ordem certa (testes → Apps Script → conferência → git push) e para no primeiro erro.
- **A tela confere as versões ao abrir**, antes de pedir qualquer dado: servidor antigo demais → aviso "Atualização necessária" (em vez de erro técnico); tela atrás do servidor → atualiza o cache sozinha, uma vez por versão.

### Novidades
- **Botão "Dar baixa"** (termo de mercado para quitar um título) nas contas a pagar e a receber do painel, no lugar de "Pagar"/"Receber"; a janela abre como "Registrar pagamento/recebimento". O resultado continua "Pago"/"Recebido".
- **Ícone ⓘ (Sobre)** no topo (celular) e na barra lateral (computador): versão da tela e do servidor (com data), como o app está rodando e o botão **Atualizar aplicativo** (limpa o cache da PWA). Créditos: **DevDias Tech Solutions**. A tela de PIN também mostra a versão.
- O servidor informa a versão (`auth.status`); um teste garante que package.json, servidor, tela e service worker têm a mesma versão e data.

### Correções
- REG-018 — tela nova falando com servidor antigo mostrava erro técnico (`Cannot read properties of undefined (reading 'slice')`) em vez de avisar.
- REG-019 — rótulo do período saía "Qui., 01 De Out. De 2026" (maiúscula em "de").
- REG-020 — a PWA podia ir ao ar com o servidor (Apps Script) desatualizado.
- REG-021 — o `verify-server.js` derrubava o Node no Windows (código 0xC0000409) por chamar `process.exit()` logo após um `fetch`; o `deploy.ps1` reprovava um servidor correto. Agora usa `process.exitCode` e um teste impede a volta (ignorando comentários).

## [1.3.0] - 2026-11-22

### Mudança de regra: regime de caixa
- **Conta paga conta no dia em que o dinheiro saiu (ou entrou).** Novo campo **Data do pagamento** (coluna `data_pagamento`). Realizado conta na data do pagamento; pendente continua contando no vencimento (previsão). Vale para a lista de lançamentos, os totais e o gráfico. Registros antigos sem a data usam o vencimento ou a data do lançamento, como antes.
- **Dar baixa pergunta a data e a forma** (Pagar/Receber no painel): padrão hoje, sem data futura na tela; a forma de pagamento usada é gravada.
- **Fechamento por dia, mês e ano no Painel**: seletor Dia / Mês / Ano com navegação. Dia mostra as movimentações do dia e os últimos 7 dias; Mês os últimos 6 meses; Ano os 12 meses e uma tabela mês a mês com o total do ano.
- Lançamento realizado ganha "Data do pagamento/recebimento" (acompanha a data do lançamento até você mudar); pendente marcado como realizado sugere hoje. A lista mostra "Pago em dd/mm" / "Recebido dd/mm".

### Correções
- REG-017 — conta paga contava no mês do vencimento ou do lançamento, e não no dia em que o dinheiro saiu.

## [1.2.0] - 2026-11-22

### Novidades
- **Painel: contas a pagar (e a receber) no radar.** Cartão logo abaixo do saldo, com contas em aberto de **todos os meses**, vencidas em destaque, total dos próximos 7 dias, botão **Pagar/Receber** (dá baixa em um toque) e "Ver todas". O indicador "A pagar (em aberto)" substitui o antigo "Pendentes".
- **Vencimento separado da data do lançamento.** Campo novo "Vencimento" em lançamentos pendentes; o mês de caixa (lista, totais e gráfico) segue o vencimento quando houver. Registros antigos não mudam.
- **Compras e vendas parceladas.** "Parcelar" no lançamento: de 2 a 60 parcelas geradas automaticamente, vencimento mensal (dia 31 vira o último dia de meses curtos), centavos de arredondamento na última parcela, opção "1ª parcela já paga". Prévia do valor e das datas antes de salvar. Editar uma parcela altera só ela; dá para excluir as parcelas pendentes de um parcelamento de uma vez.
- Lançamentos: filtro por situação (Todas / Pendentes / Realizadas); "Pendentes" mostra todos os meses, do vencimento mais próximo ao mais distante.
- Planilha: 4 colunas novas no fim da aba `lancamentos` (`vencimento`, `parcela`, `parcelas`, `grupo_id`), criadas automaticamente.

### Correções
- REG-015 — contas de outros meses (vencidas ou futuras) não apareciam no painel; só pendências do mês pela data do lançamento.
- REG-016 — compra parcelada exigia lançar cada parcela à mão e o vencimento se misturava com a data do lançamento.
- Datas inexistentes (ex.: 31/02) passam a ser recusadas.

## [1.1.0] - 2026-11-21

### Mudança de arquitetura da PWA
- A PWA **deixa de embutir o app em iframe** e passa a rodar a tela do app direto no GitHub Pages, falando com o Apps Script como uma **API HTTP** (`doPost`, POST `text/plain` sem cookies, sem preflight CORS). Não depende mais de conta Google logada nem de cookies de terceiros.
- `npm run build` gera `pwa/index.html` a partir do mesmo código das telas (`apps-script/`): um só código para o link do Apps Script e para a PWA. Um teste confere que o arquivo gerado está em dia.
- Barra de status do Android acompanha a cor da marca definida em Ajustes; no iPhone a faixa do topo usa a cor da marca (áreas seguras).
- O PIN passa a poder ser lembrado no aparelho de verdade (a PWA tem armazenamento próprio).

### Correções
- REG-013 — a PWA embutia o app em iframe: ficava com o tamanho padrão (300x150) e depois nem carregava. (Teste revisado: a PWA não usa mais iframe.)
- REG-014 — PWA em iframe quebrava no celular: "Não foi possível abrir o arquivo" (Drive) com várias contas Google e erro 401 em aba anônima.

## [1.0.1] - 2026-11-21

### Correções
- REG-013 — o iframe da PWA ficava com o tamanho padrão (300x150) em vez de ocupar a tela toda; a tela de PIN aparecia cortada no canto.

## [1.0.0] - 2026-11-19

### Novidades
- **PWA** instalável (Android e iPhone) publicada no GitHub Pages: ícones da marca DoSim, tela cheia, status bar e splash na cor da marca, funciona dentro do app instalado e se atualiza sozinha.
- **PIN de acesso** (propriedade de script `APP_PIN`), com bloqueio após 5 tentativas erradas por 15 minutos. Necessário para o app poder ser público dentro da PWA.
- **Suíte de testes automáticos** (backend, frontend, estrutura, PWA, regressões) e pipeline no GitHub Actions: o Pages só é publicado se os testes passarem.
- Cores da marca seguem o que for definido em Ajustes (o app avisa a PWA via `postMessage`).
- Fluxo de caixa: painel, lançamentos (formas de pagamento/recebimento, máscara bancária), catálogo, contatos (cliente/fornecedor), categorias, ajustes com paleta e logo.

### Correções (cada uma coberta por teste)
- REG-001 — datas viravam `Date` no Sheets e apareciam quebradas.
- REG-002 — abas antigas não recebiam colunas novas (migração automática, sem perder dados).
- REG-003 — `appsscript.json` com BOM travava o clasp.
- REG-004 — gráfico dos 6 meses estourava a tela do celular; agora é desenhado na largura real, com folga calculada pelo maior valor.
- REG-005 — valores monetários com máscara bancária (1000 → R$ 10,00).
- REG-006 — atualizar um registro não troca mais `id` nem `criado_em`.
- REG-007 — trava de gravação não fica presa quando há erro.
- REG-008 — o app só pode ser embutido na PWA se o iframe for permitido (`ALLOWALL`).
- REG-009 — ícone inexistente deixava item do menu em branco.
- REG-010 — ações disparavam duas vezes (ouvintes acumulados entre telas).
- REG-011 — troca de abas de Cadastros apagava o destaque.
- REG-012 — com PIN ativo, nenhum dado carrega antes do PIN.
