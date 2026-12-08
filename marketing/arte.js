const {chromium}=require('playwright'),path=require('path');
(async()=>{const br=await chromium.launch(),p=await br.newPage({viewport:{width:1920,height:3600},deviceScaleFactor:1});
await p.goto('file://'+path.join(__dirname,'arte.html'));await p.waitForTimeout(800);
for(const [id,n] of [['hero','arte-1-hero.png'],['trio','arte-2-celular.png'],['desk','arte-3-desktop.png']]) await p.locator('#'+id).screenshot({path:path.join(__dirname,'prints',n)});
await br.close()})();
