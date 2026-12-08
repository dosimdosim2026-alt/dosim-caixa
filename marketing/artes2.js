const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const NOME=process.env.NOME||'Caixeiro', OUT=path.join(__dirname,'prints','artes-'+NOME.toLowerCase().replace(/[^a-z0-9]+/g,'-'));
fs.mkdirSync(OUT,{recursive:true});
const P='file://'+path.join(__dirname,'prints')+'/';
const rod=NOME+' · gestão de caixa por DevDias Tech Solutions';
const css=`*{box-sizing:border-box;margin:0}body{font-family:Inter,"Helvetica Neue",Arial,sans-serif;color:#1c1917}
.art{position:relative;overflow:hidden;background:radial-gradient(1000px 700px at 90% 0%,#fed7aa 0%,transparent 60%),linear-gradient(135deg,#fff7ed,#ffedd5 55%,#fdba74)}
.v{width:1080px;height:1350px}.h{width:1920px;height:1080px}
.kick{position:absolute;left:70px;top:64px;font-size:22px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;color:#c2410c}
h1{position:absolute;left:70px;top:104px;width:940px;font-size:68px;line-height:1.04;letter-spacing:-2.2px;font-weight:800;color:#431407}
.sub{position:absolute;left:70px;top:290px;width:820px;font-size:28px;line-height:1.35;color:#7c2d12}
.win{position:absolute;background:#fff;border-radius:22px;box-shadow:0 36px 80px rgba(67,20,7,.32),0 0 0 1px rgba(0,0,0,.06);overflow:hidden}
.bar{height:42px;background:#f4f4f5;display:flex;align-items:center;gap:8px;padding:0 16px}.bar i{width:12px;height:12px;border-radius:50%;background:#d4d4d8}.bar i:nth-child(1){background:#fb7185}.bar i:nth-child(2){background:#fbbf24}.bar i:nth-child(3){background:#4ade80}
.win img{display:block;width:100%}
.ph{position:absolute;border-radius:50px;background:#111;padding:10px;box-shadow:0 36px 76px rgba(67,20,7,.4)}
.ph .scr{width:100%;height:100%;border-radius:41px;overflow:hidden;background:#f5f6fa;padding-top:34px}.ph img{width:100%;display:block}
.ph:before{content:"";position:absolute;top:19px;left:50%;width:84px;height:24px;margin-left:-42px;background:#111;border-radius:18px;z-index:2}
ul{position:absolute;list-style:none;padding:0}
li{display:flex;gap:16px;align-items:flex-start;font-size:27px;line-height:1.28;font-weight:600;color:#431407;margin-bottom:20px}
li:before{content:"✓";flex:none;width:36px;height:36px;border-radius:50%;background:#c2410c;color:#fff;font-size:21px;display:grid;place-items:center;margin-top:1px}
.brand{position:absolute;left:0;right:0;text-align:center;font-size:21px;font-weight:700;color:#9a3412;bottom:34px}
.badge{position:absolute;background:#431407;color:#fff;border-radius:99px;padding:14px 26px;font-size:24px;font-weight:700}`;
const tabs=[
 ['painel','Painel','Seu negócio num relance.','Veja como o mês está indo sem abrir planilha nenhuma.',['Saldo, entradas e saídas do dia, do mês ou do ano','Vendido × recebido, sem confusão','Contas a pagar e a receber com “Dar baixa”'],'d-1-painel','m-1-painel'],
 ['lancamentos','Lançamentos','Cada venda e cada conta no lugar certo.','Registre, consulte e filtre tudo o que entra e sai.',['Vendas com vários produtos e taxa de entrega','Filtros por categoria, forma de pagamento e situação','Totais do período sempre à vista'],'d-2-lancamentos','m-2-lancamentos'],
 ['catalogo','Catálogo','Produtos e despesas prontos para lançar.','Cadastre uma vez e selecione na hora de lançar.',['Produtos, serviços e despesas recorrentes','Valor padrão já cadastrado','Busca rápida pelo nome'],'d-3-catalogo','m-4-catalogo'],
 ['contatos','Contatos','Clientes e fornecedores organizados.','Um cadastro só para quem compra e para quem vende para você.',['Cliente, fornecedor ou os dois no mesmo contato','Telefone e observações à mão','Filtro por clientes e fornecedores'],'d-4-contatos','m-5-contatos'],
 ['categorias','Categorias','Entradas e saídas organizadas por cor.','Entenda para onde vai o dinheiro do seu negócio.',['Categorias de entrada e de saída','Uma cor para cada categoria','Veja onde a categoria é usada antes de excluir'],'d-7-categorias','m-6-categorias'],
 ['ajustes','Ajustes','Sua marca, suas regras.','O app com o nome, o logo e as cores do seu negócio.',['Nome, logo e paleta de cores','Tema claro, escuro ou automático','Backup automático diário'],'d-8-ajustes','m-7-ajustes'],
];
let html='<style>'+css+'</style>';
tabs.forEach(t=>{html+=`<div class="art v" id="${t[0]}">
<div class="kick">${t[1]}</div><h1>${t[2]}</h1><div class="sub" style="top:${t[2].length<30?215:290}px">${t[3]}</div>
<div class="win" style="left:70px;top:${t[2].length<30?330:390}px;width:820px"><div class="bar"><i></i><i></i><i></i></div><img src="${P}${t[5]}.png"></div>
<div class="ph" style="left:720px;top:${t[2].length<30?460:520}px;width:290px;height:650px"><div class="scr"><img src="${P}${t[6]}.png"></div></div>
<ul style="left:70px;top:${t[2].length<30?925:985}px;width:610px">${t[4].map(x=>`<li>${x}</li>`).join('')}</ul>
<div class="brand">${rod}</div></div>`;});
html+=`<div class="art v" id="personalizacao">
<div class="kick">Personalização</div><h1>Com a cara do seu negócio.</h1><div class="sub" style="top:215px">O mesmo app, com nome, logo e cores da sua marca. E, se precisar de algo a mais, a gente desenvolve sob medida.</div>
${[1,2,3].map((n,i)=>`<div class="ph" style="left:${50+i*335}px;top:${i==1?390:450}px;width:310px;height:566px"><div class="scr"><img src="${P}b-m-${n}.png"></div></div>`).join('')}
<ul style="left:70px;top:1050px;width:940px"><li>Nome, logo e paleta de cores da sua marca</li><li>Funcionalidades sob medida para o seu jeito de trabalhar</li></ul>
<div class="badge" style="left:70px;top:1215px">Personalizações sob demanda · valor à parte</div>
<div class="brand" style="text-align:right;right:70px;left:auto;bottom:34px;font-size:18px">${NOME}</div></div>`;
fs.writeFileSync(path.join(__dirname,'artes2.html'),html);
(async()=>{const br=await chromium.launch(),p=await br.newPage({viewport:{width:1200,height:1500},deviceScaleFactor:1});
await p.goto('file://'+path.join(__dirname,'artes2.html'));await p.waitForTimeout(800);
for(const t of [...tabs.map(t=>t[0]),'personalizacao']) await p.locator('#'+t).screenshot({path:path.join(OUT,t+'.png')});
await br.close();console.log(OUT)})();
