import {analyze} from './analysis.js';
import {detect} from './patterns.js';
export function weekly(P){
  const by=new Map();
  for(const p of P){const d=new Date(p.t+'T00:00:00Z'),k=new Date(d-((d.getUTCDay()+6)%7)*864e5).toISOString().slice(0,10),w=by.get(k);
    if(!w)by.set(k,{t:p.t,o:p.o,h:p.h,l:p.l,c:p.c});else{w.h=Math.max(w.h,p.h);w.l=Math.min(w.l,p.l);w.c=p.c;w.t=p.t}}
  return[...by.values()];
}
// Classifica um par: Possível oportunidade, Acompanhar ou Atenção, sempre com justificativa.
export function radar(P,ohlc,profile,amount=10000,agg=false){
  const a=analyze(P,profile,amount);
  if(a.error||agg)return{cls:'Atenção',dir:'neutro',score:null,sw:null,be:null,p7:null,incerteza:'alto',fav:[],contra:[],motivos:[a.error||'A fonte entregou dados agregados, sem série diária confiável para este período.']};
  const W=analyze(weekly(P),profile,amount),sw=W.error?null:W.score,dir=a.score>=.2?'alta':a.score<=-.2?'baixa':'neutro',sg=dir==='alta'?1:dir==='baixa'?-1:0;
  const fav=a.signals.filter(s=>s.v*sg>0).map(s=>s.n),contra=a.signals.filter(s=>s.v*sg<0).map(s=>s.n),p7=a.rows[1].prob,n=P.length;
  const pats=detect(P,ohlc).filter(p=>P.findIndex(x=>x.t===p.ident)>=n-20);
  const bad=pats.filter(p=>p.estado==='Invalidada'||(sg&&p.dir!=='neutro'&&p.dir!==dir)),good=pats.filter(p=>sg&&p.dir===dir&&p.estado!=='Invalidada');
  const rsi=parseFloat(a.signals.find(s=>s.n==='RSI(14)').txt),extreme=(dir==='alta'&&rsi>70)||(dir==='baixa'&&rsi<30);
  const diverg=sw!=null&&sg!==0&&Math.sign(sw)*sg<0&&Math.abs(sw)>=.4,costBad=p7<.25;
  const cls=costBad||diverg||extreme||bad.length?'Atenção':Math.abs(a.score)>=.6&&contra.length<=1&&(sw==null||Math.sign(sw)*sg>=0)?'Possível oportunidade':'Acompanhar';
  const motivos=[`Sinais técnicos diários: placar ${a.score.toFixed(2)} (${dir}); RSI ${rsi.toFixed(0)}`,
    sw==null?'Sem dados suficientes para confluência semanal':diverg?`Divergência: o semanal (${sw.toFixed(2)}) contraria o diário`:Math.sign(sw)*sg>0?`Confluência: semanal (${sw.toFixed(2)}) na mesma direção`:`Semanal neutro ou fraco (${sw.toFixed(2)})`,
    `Custos: equilíbrio de ida e volta ${a.be.toFixed(2)}%; chance de superá-lo em 7 dias ${(p7*100).toFixed(0)}%${costBad?' — custos pesam mais que o movimento típico':''}`,
    ...good.map(p=>`Padrão a favor: ${p.nome} (${p.estado.toLowerCase()})`),...bad.map(p=>`Padrão de alerta: ${p.nome} (${p.estado.toLowerCase()})`),...(extreme?['RSI em extremo contra a direção: risco de correção']:[])];
  const incerteza=costBad?'alto':Math.abs(a.score)>=.8&&sw!=null&&Math.sign(sw)*sg>0?'baixo':Math.abs(a.score)>=.4?'médio':'alto';
  return{cls,dir,score:a.score,sw,be:a.be,p7,incerteza,fav,contra,motivos};
}
