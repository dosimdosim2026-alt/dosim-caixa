const path=require('path'),fs=require('fs'),vm=require('vm');
const V=path.join(__dirname,'..');
const {loadBackend}=require(V+'/tests/helpers/gas-mock');
exports.criar=function(){
  const b=loadBackend();
  new vm.Script(fs.readFileSync(V+'/marketing/Demo.gs','utf8'),{filename:'Demo.gs'}).runInContext(b.ctx);
  return b;
};
if(require.main===module){
  const b=exports.criar();
  console.log(b.run("demoGerar('2026-12-04')"));
  const rows=b.call('lancamentos.list',{});
  console.log('rows',rows.length||Object.keys(rows));
  for(const m of ['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12']){
    const l=b.call('lancamentos.list',{mes:m,por:'venda'});const arr=Array.isArray(l)?l:l.rows||l.itens||[];
    let e=0,s=0;arr.forEach(r=>{if(r.status==='pago'){r.tipo==='entrada'?e+=+r.valor:s+=+r.valor}});
    console.log(m,arr.length,'ent',e.toFixed(0),'sai',s.toFixed(0),'saldo',(e-s).toFixed(0));
  }
}
