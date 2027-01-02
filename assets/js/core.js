// Taxa em valor (moeda de pagamento/recebimento); IOF em % ou em valor digitado. Tudo explícito, sem custos escondidos.
const pc=(base,x)=>base*x/100;
export const cost=({qtd,cambio,taxa=0,iofPct=0,iofVal=null})=>{const base=qtd*cambio,iof=iofVal??pc(base,iofPct);return{base,iof,total:base+taxa+iof}};
export const qtyFromTotal=({total,cambio,taxa=0,iofPct=0,iofVal=null})=>{const base=iofVal!=null?total-taxa-iofVal:(total-taxa)/(1+iofPct/100);return{base,qtd:base/cambio,iof:iofVal??pc(base,iofPct)}};
export const sale=({qtd,cambio,taxa=0,iofPct=0,iofVal=null})=>{const base=qtd*cambio,iof=iofVal??pc(base,iofPct);return{base,iof,liquido:base-taxa-iof}};
export const saleRateFor=({liquido,qtd,taxa=0,iofPct=0,iofVal=null})=>(iofVal!=null?liquido+taxa+iofVal:(liquido+taxa)/(1-iofPct/100))/qtd;
// IOF sugerido (valores de exemplo, editáveis): pagar em reais; receber em reais; entre moedas estrangeiras não se presume IOF.
export const iofDefault=(buy,pay,cfg)=>pay==='BRL'?cfg.iofCompra:buy==='BRL'?cfg.iofVenda:0;
export const ratio=(A,B)=>{const m=new Map(B.map(p=>[p.t,p.c]));return A.filter(p=>m.has(p.t)).map(p=>({t:p.t,c:p.c/m.get(p.t)}))};
export const breakEven=(tp,ip,sp,sip)=>((1+(tp+ip)/100)/(1-(sp+sip)/100)-1)*100;
export const winRate=(c,h,be)=>{let w=0,n=0;for(let i=0;i+h<c.length;i++){n++;if(c[i+h]/c[i]-1>be/100)w++}return n?w/n:null};
// Posições em R$: custo médio com taxas; vendas baixam saldo e custo proporcionalmente e geram resultado realizado.
export function positions(lots,vendas){
  const ev=[...lots.map(l=>({d:l.date,id:l.id,l})),...vendas.map(v=>({d:v.date,id:v.id,v}))].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id-b.id),P={};
  for(const e of ev){const m=(e.l||e.v).moeda,x=P[m]??={moeda:m,units:0,cost:0,real:0};
    if(e.l){x.units+=e.l.qtd;x.cost+=e.l.brl}
    else{const q=Math.min(e.v.qtd,x.units),avg=x.units?x.cost/x.units:0;x.real+=e.v.brl-avg*q;x.cost-=avg*q;x.units-=q}}
  return Object.values(P).map(x=>({...x,avg:x.units>1e-9?x.cost/x.units:0}));
}
export const hits=(al,m,rec,px)=>al.filter(a=>a.ativo&&a.moeda===m&&a.rec===rec&&px>=a.alvo);
const D=/^\d{4}-\d{2}-\d{2}$/,C=/^[A-Z]{3}$/,p=x=>Number.isFinite(x)&&x>0,z=x=>Number.isFinite(x)&&x>=0,cl=s=>String(s??'').replace(/[<>&"'`]/g,'').slice(0,60);
export function parseBackup(t){
  let d;try{d=JSON.parse(t)}catch{return{erro:'Arquivo inválido: não é um JSON.'}}
  if(d?.app!=='investimento-em-moedas-v2')return{erro:'Este arquivo não é um backup desta versão do site.'};
  const L=d.lots,V=d.vendas??[],A=d.alertas??[],bad=m=>({erro:`Há ${m} inválidos no arquivo. Nada foi importado.`});
  if(!Array.isArray(L)||!L.every(l=>l&&Number.isFinite(l.id)&&D.test(l.date)&&C.test(l.moeda)&&C.test(l.pag)&&p(l.cambio)&&p(l.qtd)&&z(l.taxa)&&z(l.iof)&&p(l.total)&&p(l.brl)))return bad('registros de compra');
  if(!Array.isArray(V)||!V.every(v=>v&&Number.isFinite(v.id)&&D.test(v.date)&&C.test(v.moeda)&&C.test(v.rec)&&p(v.qtd)&&p(v.cambio)&&z(v.brl)))return bad('registros de venda');
  if(!Array.isArray(A)||!A.every(a=>a&&Number.isFinite(a.id)&&C.test(a.moeda)&&C.test(a.rec)&&p(a.alvo)))return bad('avisos');
  const c=d.cfg||{},cfg=Object.fromEntries(['iofCompra','iofVenda','aTaxa','aIof','aVTaxa','aVIof'].filter(k=>z(c[k])).map(k=>[k,c[k]]));
  return{dados:{lots:L.map(l=>({id:l.id,date:l.date,moeda:l.moeda,pag:l.pag,cambio:l.cambio,qtd:l.qtd,taxa:l.taxa,iof:l.iof,total:l.total,brl:l.brl})),
    vendas:V.map(v=>({id:v.id,date:v.date,moeda:v.moeda,rec:v.rec,cambio:v.cambio,qtd:v.qtd,taxa:z(v.taxa)?v.taxa:0,iof:z(v.iof)?v.iof:0,liquido:z(v.liquido)?v.liquido:0,brl:v.brl})),
    alertas:A.map(a=>({id:a.id,moeda:a.moeda,rec:a.rec,alvo:a.alvo,desc:cl(a.desc),ativo:!!a.ativo})),cfg,extra:(Array.isArray(d.extra)?d.extra:[]).filter(x=>C.test(x))}};
}

// Posição do preço atual na faixa dos últimos 12 meses: 0 = mínima, 1 = máxima.
export const rangePos=c=>{const mn=Math.min(...c),mx=Math.max(...c);return mx>mn?(c[c.length-1]-mn)/(mx-mn):null};
// Melhor para comprar: a mais perto da mínima (só se estiver na faixa baixa). Melhor para vender: a mais perto da máxima entre as que o usuário possui (só se estiver na faixa alta).
export function pickBest(rows,lowMax=.4,highMin=.6){
  const ok=rows.filter(r=>r.pos!=null),b=[...ok].sort((a,z)=>a.pos-z.pos)[0],s=ok.filter(r=>r.held).sort((a,z)=>z.pos-a.pos)[0];
  return{buy:b&&b.pos<=lowMax?b.m:null,sell:s&&s.pos>=highMin?s.m:null};
}

// Valor com símbolo da moeda (ex.: R$ 1.000,00) e leitura tolerante de números digitados (1.000,50 | 1000.5 | R$ 10).
export const fmtMoney=(v,code)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:code}).format(v)}catch{return `${code} ${v.toLocaleString('pt-BR',{minimumFractionDigits:2})}`}};
export const pnum=t=>{let s=String(t).replace(/[^\d.,]/g,'');if(!s)return NaN;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return parseFloat(s)};
