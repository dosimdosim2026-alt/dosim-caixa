const path=require('path'),fs=require('fs');
const V=path.join(__dirname,'..');
const {criar}=require('./rodar');
const {chromium}=require('playwright');
const OUT=path.join(__dirname,'prints');
(async()=>{
  const b=criar(); b.run("demoGerar('2026-12-19')");
  const url=fs.readFileSync(V+'/pwa/config.js','utf8').match(/APP_URL: '([^']+)'/)[1];
  const br=await chromium.launch();
  async function abrir(w,h,dsf,mobile,bk=b){
    const ctx=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,isMobile:!!mobile,hasTouch:!!mobile,serviceWorkers:'block',locale:'pt-BR'});
    const page=await ctx.newPage(); page.on('pageerror',e=>console.log('ERR',e.message));
    await page.route(url+'**',async r=>{const {route,payload}=JSON.parse(r.request().postData());let out;
      try{ out=route==='backup.status'?{ok:true,data:{auto:true,dias:30,pastaUrl:'#',ultimo:{ok:true,tipo:'auto',quando:'2026-12-19 03:00'},lista:[{data:'2026-12-19',hora:'03:00',tipo:'auto',url:'#'},{data:'2026-12-18',hora:'03:00',tipo:'auto',url:'#'},{data:'2026-12-17',hora:'03:00',tipo:'auto',url:'#'}]}}:{ok:true,data:bk.call(route,payload,'')}; }catch(e){out={ok:false,error:String(e.message||e)}}
      r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(out)})});
    await page.addInitScript(()=>{const D=Date,f=new D('2026-12-19T11:00:00-03:00').getTime();globalThis.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(f)}static now(){return f}}});
    await page.goto('file://'+V+'/pwa/index.html'); await page.waitForTimeout(2000); return page;
  }
  const go=async(p,id,ms=1500)=>{await p.evaluate(i=>App.go(i),id);await p.waitForTimeout(ms)};
  const ver=async(p,nome)=>{ // abre a venda do cliente em modo leitura
    await p.evaluate(()=>{const L=[...document.querySelectorAll('.list.lanc .item.pedido')];const it=L.find(e=>/\d+× [^]*\d+× /.test(e.textContent)&&!/A receber/.test(e.textContent))||L.find(e=>/\d+× [^]*\d+× /.test(e.textContent))||L[0];it.click()});
    await p.waitForTimeout(900); await p.screenshot({path:OUT+'/'+nome});
    await p.click('.ov [data-x]'); await p.waitForTimeout(500);
  };
  let p=await abrir(1440,900,2,false);
  await go(p,'dashboard'); await p.screenshot({path:OUT+'/d-1-painel.png'});
  await p.click('text=Ano').catch(()=>{}); await p.waitForTimeout(1500); await p.screenshot({path:OUT+'/d-5-ano.png'});
  await go(p,'lancamentos'); await p.screenshot({path:OUT+'/d-2-lancamentos.png'});
  await ver(p,'d-6-venda.png');
  await go(p,'catalogo'); await p.screenshot({path:OUT+'/d-3-catalogo.png'});
  await go(p,'contatos'); await p.screenshot({path:OUT+'/d-4-contatos.png'});
  await go(p,'categorias'); await p.screenshot({path:OUT+'/d-7-categorias.png'});
  await go(p,'config',2200); await p.screenshot({path:OUT+'/d-8-ajustes.png'});
  p=await abrir(412,892,3,true);
  await go(p,'dashboard'); await p.screenshot({path:OUT+'/m-1-painel.png'});
  await go(p,'lancamentos'); await p.screenshot({path:OUT+'/m-2-lancamentos.png'});
  await ver(p,'m-3-venda.png');
  await go(p,'catalogo'); await p.screenshot({path:OUT+'/m-4-catalogo.png'});
  await go(p,'contatos'); await p.screenshot({path:OUT+'/m-5-contatos.png'});
  await go(p,'categorias'); await p.screenshot({path:OUT+'/m-6-categorias.png'});
  await go(p,'config',2200); await p.screenshot({path:OUT+'/m-7-ajustes.png'});
  const marcas=[['Doce Fornada','Padaria & Confeitaria','#C2410C'],['Oficina Prime','Mecânica e Serviços Automotivos','#1D4ED8'],['Studio Bela','Beleza e Bem-estar','#7C3AED']];
  for(let i=0;i<marcas.length;i++){
    const bk=criar(); bk.run("demoGerar('2026-12-19')");
    bk.call('settings.save',{empresa:marcas[i][0],slogan:marcas[i][1],primary:marcas[i][2],tema:'light'});
    let q=await abrir(1440,900,2,false,bk); await go(q,'dashboard'); await q.screenshot({path:OUT+'/b-d-'+(i+1)+'.png',clip:{x:0,y:0,width:1440,height:470}});
    q=await abrir(412,892,3,true,bk); await go(q,'dashboard'); await q.screenshot({path:OUT+'/b-m-'+(i+1)+'.png',clip:{x:0,y:0,width:412,height:720}});
  }
  await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
