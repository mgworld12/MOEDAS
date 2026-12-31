const f=x=>x/100;
// Compra na Wise: taxa e IOF saem do valor em reais antes da conversão.
export const lot=l=>{const fees=l.taxa+l.iof,final=(l.total-fees)/l.rate;return{fees,gross:l.total/l.rate,feesFx:fees/l.rate,final,avg:final>0?l.total/final:null}};
export const totalFromReceive=(Q,rate,taxa,iof)=>Q*rate+taxa+iof;
export const saleNet=(u,r,s)=>u*r*(1-f(s.fee))*(1-f(s.iof));
export const targetRate=(cost,u,g,s)=>cost*(1+g/100)/(u*(1-f(s.fee))*(1-f(s.iof)));
// Custo médio com taxas; vendas reduzem saldo e custo proporcionalmente e geram resultado realizado.
export function positions(lots,vendas){
  const ev=[...lots.map(l=>({d:l.date,id:l.id,l})),...vendas.map(v=>({d:v.date,id:v.id,v}))].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id-b.id),P={};
  for(const e of ev){const m=(e.l||e.v).moeda,x=P[m]??={moeda:m,units:0,cost:0,real:0};
    if(e.l){x.units+=lot(e.l).final;x.cost+=e.l.total}
    else{const q=Math.min(e.v.qtd,x.units),avg=x.units?x.cost/x.units:0;x.real+=e.v.recebido-avg*q;x.cost-=avg*q;x.units-=q}}
  return Object.values(P).map(x=>({...x,avg:x.units>1e-9?x.cost/x.units:0}));
}
export const hits=(al,m,px)=>al.filter(a=>a.ativo&&a.moeda===m&&px>=a.alvo);
const D=/^\d{4}-\d{2}-\d{2}$/,C=/^[A-Z]{3}$/,p=x=>Number.isFinite(x)&&x>0,z=x=>Number.isFinite(x)&&x>=0,cl=s=>String(s??'').replace(/[<>&"'`]/g,'').slice(0,60);
export function parseBackup(t){
  let d;try{d=JSON.parse(t)}catch{return{erro:'Arquivo inválido: não é um JSON.'}}
  if(d?.app!=='investimento-em-moedas-v1')return{erro:'Este arquivo não é um backup deste site.'};
  const lots=d.lots,vendas=d.vendas??[],alertas=d.alertas??[];
  if(!Array.isArray(lots)||!lots.every(l=>l&&Number.isFinite(l.id)&&D.test(l.date)&&C.test(l.moeda)&&p(l.rate)&&p(l.total)&&z(l.taxa)&&z(l.iof)&&l.taxa+l.iof<l.total))return{erro:'Há compras inválidas no arquivo. Nada foi importado.'};
  if(!Array.isArray(vendas)||!vendas.every(v=>v&&Number.isFinite(v.id)&&D.test(v.date)&&C.test(v.moeda)&&p(v.qtd)&&p(v.rate)&&z(v.recebido)))return{erro:'Há vendas inválidas no arquivo. Nada foi importado.'};
  if(!Array.isArray(alertas)||!alertas.every(a=>a&&Number.isFinite(a.id)&&C.test(a.moeda)&&p(a.alvo)))return{erro:'Há avisos inválidos no arquivo. Nada foi importado.'};
  const s=d.venda&&z(d.venda.fee)&&z(d.venda.iof)?{fee:d.venda.fee,iof:d.venda.iof}:undefined;
  return{dados:{lots:lots.map(l=>({id:l.id,date:l.date,moeda:l.moeda,rate:l.rate,total:l.total,taxa:l.taxa,iof:l.iof})),vendas:vendas.map(v=>({id:v.id,date:v.date,moeda:v.moeda,qtd:v.qtd,rate:v.rate,recebido:v.recebido})),alertas:alertas.map(a=>({id:a.id,moeda:a.moeda,alvo:a.alvo,desc:cl(a.desc),ativo:!!a.ativo})),...(s?{venda:s}:{}),...(z(d.compra?.fee)?{compra:{fee:d.compra.fee}}:{})}};
}
