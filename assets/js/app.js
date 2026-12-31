import {CURRENCIES,SYM,badge} from './config.js';
import {kvGet,kvSet} from './storage.js';
import {getSeries} from './sources.js';
import {lot,totalFromReceive,positions,saleNet,targetRate,hits,parseBackup} from './core.js';
const $=(s,r=document)=>r.querySelector(s),last=a=>a[a.length-1],ALL=Object.keys(CURRENCIES).filter(c=>c!=='BRL');
const nf=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const R=n=>'R$ '+nf(n,2),pc=n=>Number.isFinite(n)?(n>0?'+':'')+nf(n,2)+'%':'—',day=()=>new Date().toISOString().slice(0,10),dt=d=>d.split('-').reverse().join('/');
const opt=(a,s)=>a.map(c=>`<option value="${c}"${c===s?' selected':''}>${SYM[c]} ${c} — ${CURRENCIES[c]}</option>`).join('');
let S={lots:[],vendas:[],hoje:{},venda:{fee:.6,iof:.38},compra:{fee:.8},cmp:['USD','EUR','GBP'],alertas:[],theme:'dark'};
const save=()=>kvSet('v1',S),refs={};
async function ref(m){if(refs[m]&&Date.now()-refs[m].at<3e5)return refs[m];try{const r=await getSeries(m,'BRL',10),p=last(r.points);return refs[m]={v:p.c,t:p.t,stale:r.stale,at:Date.now()}}catch{return refs[m]={v:null,at:Date.now()}}}
const rate=m=>S.hoje[m]?.v??refs[m]?.v;
const theme=()=>{document.documentElement.dataset.theme=S.theme};
function notify(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','alert');document.body.append(t)}
  const r=document.createElement('div'),s=document.createElement('span'),b=document.createElement('button');s.textContent=msg;b.textContent='Fechar';b.onclick=()=>r.remove();r.append(s,b);t.append(r);
  if('Notification' in window&&Notification.permission==='granted')try{new Notification('Investimento em Moedas',{body:msg})}catch{}}

/* ---------- compra ---------- */
const F={m:$('#cm'),d:$('#cd'),r:$('#cr'),t:$('#ct'),i:$('#ci'),T:$('#cT'),Q:$('#cQ')},n=e=>parseFloat(e.value);let edited='T',manual=false;
function calc(){
  const r=n(F.r),t=n(F.t)||0,i=n(F.i)||0;if(!(r>0)){$('#cp').textContent='';return}
  if(edited==='T'){const T=n(F.T);F.Q.value=T>0?+((T-t-i)/r).toFixed(6):''}else{const Q=n(F.Q);F.T.value=Q>0?+totalFromReceive(Q,r,t,i).toFixed(2):''}
  const T=n(F.T),Q=n(F.Q);$('#cp').innerHTML=T>0&&Q>0?`Você recebe <b>${nf(Q,4)} ${F.m.value}</b> (bruto ${nf(T/r,4)} − taxas ${nf((t+i)/r,4)}). Custo médio com taxas: <b>${R(T/Q)}</b> por unidade.`:'';
}
async function fillRate(){
  if(manual)return;const m=F.m.value,d=F.d.value;$('#cn').textContent='';F.r.value='';
  try{let v,when;if(!d||d>=day()){const x=await ref(m);v=x.v;when=x.t}else{const s=await getSeries(m,'BRL',400),q=s.points.filter(p=>p.t<=d);const p=q.length?last(q):s.points[0];v=p.c;when=p.t}
    if(v>0){F.r.value=+v.toFixed(5);$('#cn').textContent=`Cotação de referência do Banco Central (${dt(when)}). Troque pela cotação da Wise.`}else throw 0}catch{$('#cn').textContent='Sem cotação de referência para esta moeda: informe a cotação da Wise.'}
  calc();
}
F.T.oninput=()=>{edited='T';calc()};F.Q.oninput=()=>{edited='Q';calc()};F.t.oninput=F.i.oninput=calc;F.r.oninput=()=>{manual=true;calc()};
F.m.onchange=F.d.onchange=()=>{manual=false;fillRate()};
$('#cadd').onclick=()=>{
  const l={id:Date.now(),date:F.d.value,moeda:F.m.value,rate:n(F.r),total:n(F.T),taxa:n(F.t)||0,iof:n(F.i)||0};
  if(!(l.date&&l.rate>0&&l.total>0&&l.taxa>=0&&l.iof>=0&&l.taxa+l.iof<l.total))return alert('Confira data, cotação, valor e taxas (as taxas precisam ser menores que o valor pago).');
  S.lots.push(l);save();F.T.value=F.Q.value='';$('#cp').textContent='';renderAll();
};

/* ---------- carteira ---------- */
async function renderCarteira(){
  await Promise.all([...new Set(S.lots.map(l=>l.moeda))].map(ref));
  const P=positions(S.lots,S.vendas),open=P.filter(p=>p.units>1e-9);let cost=0,val=0,miss=false;
  for(const p of open){cost+=p.cost;const r=rate(p.moeda);r>0?val+=saleNet(p.units,r,S.venda):miss=true}
  const real=P.reduce((s,p)=>s+p.real,0),pl=val-cost,has=open.length&&!miss;
  $('#resumo').innerHTML=`<div class="stat"><span>Investido (posições abertas)</span><b>${R(cost)}</b></div><div class="stat"><span>Valor atual líquido</span><b>${has?R(val):'—'}</b></div>
  <div class="stat ${has?pl>=0?'gain':'loss':''}"><span>${has&&pl<0?'Perda':'Lucro'} em aberto</span><b>${has?R(Math.abs(pl)):'—'} <small>${has?pc(pl/cost*100):''}</small></b></div><div class="stat ${real>0?'gain':real<0?'loss':''}"><span>Resultado realizado</span><b>${R(real)}</b></div>`;
  $('#lotes').innerHTML=S.lots.length?`<table><tr><th>Data</th><th>Moeda</th><th>Cotação</th><th>Valor em R$</th><th>Equivale a</th><th>Taxas</th><th>Valor final</th><th>Custo médio</th><th>Resultado hoje</th><th></th></tr>${[...S.lots].sort((a,b)=>a.date<b.date?1:-1).map(l=>{const c=lot(l),r=rate(l.moeda),pl=r>0?saleNet(c.final,r,S.venda)-l.total:null;
    return`<tr><td>${dt(l.date)}</td><td>${badge(l.moeda)}${l.moeda}</td><td>${nf(l.rate,4)}</td><td>${R(l.total)}</td><td>${nf(c.gross,4)}</td><td>${R(c.fees)}<br><small>${nf(c.feesFx,4)} ${l.moeda}</small></td><td><b>${nf(c.final,4)} ${l.moeda}</b></td><td>${R(c.avg)}</td><td class="${pl==null?'':pl>=0?'gain':'loss'}">${pl==null?'—':`${pl>=0?'Lucro':'Perda'} ${R(Math.abs(pl))} (${pc(pl/l.total*100)})`}</td><td><button data-del="${l.id}" aria-label="Excluir compra">✕</button></td></tr>`}).join('')}</table><p class="note">O resultado de cada compra é como se ela fosse vendida hoje, já com os custos de venda.</p>`:'<p class="note">Nenhuma compra registrada.</p>';
  $('#pos').innerHTML=open.length?`<table><tr><th>Moeda</th><th>Saldo</th><th>Custo médio (com taxas)</th><th>Cotação usada</th><th>Valor líquido</th><th>Resultado</th></tr>${open.map(p=>{const r=rate(p.moeda),v=r>0?saleNet(p.units,r,S.venda):null,pl=v==null?null:v-p.cost;
    return`<tr><td>${badge(p.moeda)}${p.moeda}</td><td>${nf(p.units,4)}</td><td>${R(p.avg)}</td><td><input class="mini" type="number" step="any" data-h="${p.moeda}" value="${r>0?+r.toFixed(5):''}" aria-label="Cotação de ${p.moeda}"><br><small>${S.hoje[p.moeda]?'digitada (Wise)':'referência BC'}</small></td><td>${v==null?'—':R(v)}</td><td class="${pl==null?'':pl>=0?'gain':'loss'}">${pl==null?'—':`${pl>=0?'Lucro':'Perda'} ${R(Math.abs(pl))} (${pc(pl/p.cost*100)})`}</td></tr>`}).join('')}</table><p class="note">Digite a cotação da Wise de hoje para usar o valor real; apague o campo para voltar à referência do Banco Central.</p>`:'<p class="note">Sem posições abertas.</p>';
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(confirm('Excluir esta compra?')){S.lots=S.lots.filter(l=>l.id!=b.dataset.del);save();renderAll()}});
  document.querySelectorAll('[data-h]').forEach(i=>i.onchange=()=>{const v=parseFloat(i.value);v>0?S.hoje[i.dataset.h]={v,t:Date.now()}:delete S.hoje[i.dataset.h];save();renderAll()});
}

/* ---------- venda ---------- */
async function renderVenda(){
  const open=positions(S.lots,S.vendas).filter(p=>p.units>1e-9),box=$('#venda');
  if(!open.length){box.innerHTML='<p class="note">Registre uma compra para planejar a venda.</p>';return}
  const m=open.some(p=>p.moeda===S.vm)?S.vm:open[0].moeda,p=open.find(x=>x.moeda===m);await ref(m);
  const r=rate(m),q=Math.min(Math.max(S.vq??p.units,0),p.units),g=S.meta??10,cost=q*p.avg,ok=r>0&&q>0;
  const net=ok?saleNet(q,r,S.venda):null,pl=ok?net-cost:null,tr=ok?targetRate(cost,q,g,S.venda):null,dist=ok?(tr/r-1)*100:null;
  box.innerHTML=`<div class="fgrid"><label>Moeda<select id="vm">${opt(open.map(x=>x.moeda),m)}</select></label><label>Quantidade a vender<input id="vq" type="number" step="any" value="${+q.toFixed(6)}"></label>
  <label>Meta de lucro (%)<input id="vg" type="number" step="any" value="${g}"></label><label>Taxa Wise na venda (%)<input id="vf" type="number" step="any" min="0" value="${S.venda.fee}"></label><label>IOF na venda (%)<input id="vi" type="number" step="any" min="0" value="${S.venda.iof}"></label></div>
  <p class="note">Saldo ${nf(p.units,4)} ${m} · custo médio com taxas ${R(p.avg)} · cotação usada ${ok?R(r):'—'} (${S.hoje[m]?'digitada':'referência BC'}). As taxas de venda são exemplos: ajuste.</p>
  ${ok?`<div class="two"><div class="box ${pl>=0?'gain':'loss'}"><h3>Vender hoje</h3><p>Você recebe <b class="big">${R(net)}</b><br>Custo ${R(cost)}<br><b>${pl>=0?'Lucro':'Perda'} ${R(Math.abs(pl))} (${pc(pl/cost*100)})</b></p></div>
  <div class="box"><h3>Vender ao atingir ${nf(g,2)}% de lucro</h3><p>Cotação necessária <b class="big">${R(tr)}</b><br>${dist<=0?'Meta já atingida na cotação de hoje.':`Faltam ${pc(dist)} em relação à cotação usada.`}<br>Recebe ${R(cost*(1+g/100))}</p></div></div>
  <button id="vsell">Registrar venda de hoje</button> <button id="valert">Avisar quando atingir a meta</button>`:'<p class="warn">Informe a cotação de hoje na tabela de posições para calcular.</p>'}`;
  const upd=()=>{save();renderAll()};
  $('#vm').onchange=e=>{S.vm=e.target.value;S.vq=undefined;save();renderVenda()};$('#vq').onchange=e=>{S.vq=parseFloat(e.target.value);upd()};
  $('#vg').onchange=e=>{S.meta=parseFloat(e.target.value)||10;upd()};$('#vf').onchange=e=>{S.venda.fee=Math.max(0,parseFloat(e.target.value)||0);upd()};$('#vi').onchange=e=>{S.venda.iof=Math.max(0,parseFloat(e.target.value)||0);upd()};
  if(ok){$('#vsell').onclick=()=>{if(!confirm(`Registrar a venda de ${nf(q,4)} ${m} por ${R(net)}?`))return;S.vendas.push({id:Date.now(),date:day(),moeda:m,qtd:q,rate:r,recebido:net});S.vq=undefined;upd()};
    $('#valert').onclick=async()=>{S.alertas.push({id:Date.now(),moeda:m,alvo:+tr.toFixed(6),desc:`meta de ${g}%`,ativo:true});save();if('Notification' in window&&Notification.permission==='default')try{await Notification.requestPermission()}catch{}renderAlertas();checkAlertas()}}
}
function renderAlertas(){
  $('#alertas').innerHTML=S.alertas.length?`<h3>Avisos de meta</h3><table><tr><th>Moeda</th><th>Avisar em</th><th>Motivo</th><th>Estado</th><th></th></tr>${S.alertas.map(a=>`<tr><td>${badge(a.moeda)}${a.moeda}</td><td>${R(a.alvo)}</td><td>${a.desc}</td><td>${a.ativo?'Ativo':'Atingido'}</td><td><button data-ad="${a.id}">Excluir</button></td></tr>`).join('')}</table><p class="note">O app confere a cada 5 minutos com a cotação de referência do Banco Central, e só com a página aberta.</p>`:'';
  document.querySelectorAll('[data-ad]').forEach(b=>b.onclick=()=>{S.alertas=S.alertas.filter(a=>a.id!=b.dataset.ad);save();renderAlertas()});
}
async function checkAlertas(){
  for(const m of new Set(S.alertas.filter(a=>a.ativo).map(a=>a.moeda))){const x=await ref(m);if(!(x.v>0))continue;
    for(const a of hits(S.alertas,m,x.v)){a.ativo=false;notify(`${m} chegou a ${R(x.v)} (alvo ${R(a.alvo)}, ${a.desc}).`)}}
  save();renderAlertas();
}

/* ---------- comparar ---------- */
function cmpControls(){
  $('#cmpsel').innerHTML=ALL.map(c=>`<label><input type="checkbox" data-c="${c}" ${S.cmp.includes(c)?'checked':''}>${badge(c)}${c}</label>`).join('');
  document.querySelectorAll('[data-c]').forEach(c=>c.onchange=()=>{S.cmp=[...document.querySelectorAll('[data-c]:checked')].map(x=>x.dataset.c);save();renderCmp()});
}
async function renderCmp(){
  const V=parseFloat($('#cv').value)||1000,fee=parseFloat($('#cf').value)||0;if(S.cmp.length<2){$('#cmp').innerHTML='<p class="note">Marque duas ou mais moedas.</p>';return}
  $('#cmp').textContent='Consultando…';
  const rows=await Promise.all(S.cmp.map(async m=>{try{const r=await getSeries(m,'BRL',365),c=r.points.map(p=>p.c),k=c.length,x=last(c),m90=c.slice(-63).reduce((s,v)=>s+v,0)/Math.min(63,k),ok=!r.agg&&k>=100;
    return{m,x,get:V*(1-fee/100)/x,d1:(x/c[k-2]-1)*100,d5:(x/c[Math.max(0,k-6)]-1)*100,d22:(x/c[Math.max(0,k-23)]-1)*100,cheap:ok?c.filter(v=>v>x).length/k*100:null,vs90:ok?(x/m90-1)*100:null,stale:r.stale}}catch{return{m,err:1}}}));
  const best=rows.filter(r=>r.cheap!=null).sort((a,b)=>b.cheap-a.cheap)[0]?.m;
  $('#cmp').innerHTML=`<table><tr><th>Moeda</th><th>Cotação (R$)</th><th>Recebe por ${R(V)}</th><th>Dia</th><th>5 pregões</th><th>~1 mês</th><th>Nos últimos 12 meses</th><th>vs média 90 dias</th></tr>${rows.map(r=>r.err?`<tr><td>${badge(r.m)}${r.m}</td><td colspan="7" class="note">Sem dados nas fontes</td></tr>`:`<tr><td>${badge(r.m)}${r.m}${r.m===best?' <b class="gain" style="padding:2px 6px;border-radius:10px">relativamente mais barata</b>':''}</td><td>${nf(r.x,4)}</td><td><b>${nf(r.get,4)} ${r.m}</b></td><td>${pc(r.d1)}</td><td>${pc(r.d5)}</td><td>${pc(r.d22)}</td><td>${r.cheap==null?'—':`${nf(r.cheap,0)}% dos dias foram mais caros`}</td><td>${pc(r.vs90)}</td></tr>`).join('')}</table>
  <p class="note">Comparar o preço nominal não diz qual moeda comprar: o que ajuda é ver quanto cada uma entrega por real e se está barata ou cara em relação à própria história. É uma referência, não uma previsão. Custo de compra estimado: ${nf(fee,2)}% (exemplo).</p>`;
}
$('#cv').onchange=$('#cf').onchange=()=>{S.compra.fee=parseFloat($('#cf').value)||0;save();renderCmp()};

/* ---------- letreiro, backup, início ---------- */
async function ticker(){
  const L=['USD','EUR','GBP','CHF','CAD','AUD','JPY'];await Promise.all(L.map(ref));
  const w=Object.entries(S.hoje).map(([m,x])=>`<b>${m}</b> ${nf(x.v,4)}`).join(' · ');
  $('#tick').innerHTML=`<span>Referência Banco Central (PTAX), R$ por unidade · ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>`+L.map(m=>{const v=refs[m]?.v;return`<span><b>${m==='JPY'?'JPY ×100':m}</b> ${v>0?nf(m==='JPY'?v*100:v,4):'—'}</span>`}).join('')+(w?`<span>Wise (digitadas): ${w}</span>`:'');
}
$('#bex').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'investimento-em-moedas-v1',exportadoEm:new Date().toISOString(),lots:S.lots,vendas:S.vendas,alertas:S.alertas,venda:S.venda,compra:S.compra},null,1)],{type:'application/json'}));a.download=`moedas-backup-${day()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};
$('#bim').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>5e6)return alert('Arquivo grande demais para um backup.');const r=parseBackup(await f.text());if(r.erro)return alert(r.erro);
  if(!confirm(`Substituir os dados atuais por ${r.dados.lots.length} compras, ${r.dados.vendas.length} vendas e ${r.dados.alertas.length} avisos do arquivo?`))return;Object.assign(S,r.dados);save();renderAll();renderAlertas()};
$('#theme').onclick=()=>{S.theme=S.theme==='dark'?'light':'dark';theme();save()};
const renderAll=async()=>{await renderCarteira();await renderVenda()};
(async()=>{
  const s=await kvGet('v1');if(s)S={...S,...s};theme();
  F.m.innerHTML=opt(ALL,'USD');F.d.value=day();$('#cf').value=S.compra.fee;cmpControls();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('service-worker.js').catch(()=>{});
  fillRate();renderAll();renderAlertas();renderCmp();ticker().then(()=>{renderAll()});checkAlertas();
  setInterval(()=>{ticker();checkAlertas()},3e5);
})();
