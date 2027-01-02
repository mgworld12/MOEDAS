import {CURRENCIES,fl} from './config.js';
import {kvGet,kvSet} from './storage.js';
import {getSeries} from './sources.js';
import {fmtMoney,pnum,cost,qtyFromTotal,sale,saleRateFor,iofDefault,ratio,breakEven,rangePos,pickBest,positions,hits,parseBackup} from './core.js';
const $=(s,r=document)=>r.querySelector(s),last=a=>a[a.length-1],num=s=>{const x=parseFloat($(s).value);return Number.isFinite(x)?x:NaN};
const nf=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const fnum=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:2}),R=n=>'R$ '+nf(n,2),pc=n=>Number.isFinite(n)?(n>0?'+':'')+nf(n,2)+'%':'—',day=()=>new Date().toISOString().slice(0,10),dt=d=>d.split('-').reverse().join('/');
let S={lots:[],vendas:[],hoje:{},alertas:[],extra:[],cmp:['USD','EUR','GBP'],apay:'BRL',recebe:1000,par:{a:'EUR',b:'USD',dias:180,cmp:false},theme:'dark',cfg:{iofCompra:3.5,iofVenda:.38,aTaxa:.8,aIof:3.5,aVTaxa:.6,aVIof:.38}};
const save=()=>kvSet('v2',S),refs={};
async function ref(m){if(refs[m]&&Date.now()-refs[m].at<3e5)return refs[m];try{const r=await getSeries(m,'BRL',10),p=last(r.points);return refs[m]={v:p.c,t:p.t,at:Date.now()}}catch{return refs[m]={v:null,at:Date.now()}}}
const bc=async m=>m==='BRL'?1:(await ref(m)).v,toBRL=async m=>m==='BRL'?1:(S.hoje[m]?.v??(await ref(m)).v);
const codes=()=>[...new Set(['BRL','EUR','GBP','USD',...Object.keys(CURRENCIES),...S.extra])];
const theme=()=>{document.documentElement.dataset.theme=S.theme};
function notify(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','alert');document.body.append(t)}
  const r=document.createElement('div'),s=document.createElement('span'),b=document.createElement('button');s.textContent=msg;b.textContent='Fechar';b.onclick=()=>r.remove();r.append(s,b);t.append(r);
  if('Notification' in window&&Notification.permission==='granted')try{new Notification('Investimento em Moedas',{body:msg})}catch{}}

/* seletor de moeda: sigla + minibandeira */
function fsel(host,get,set,only){
  host.classList.add('fs');
  const draw=()=>{const v=get();
    host.innerHTML=`<button type="button" class="fsb" aria-haspopup="listbox">${fl(v)}<b>${v||'—'}</b> ▾</button><ul class="fsl" role="listbox" hidden>${(only?only():codes()).map(c=>`<li><button type="button" data-v="${c}">${fl(c)}<b>${c}</b> <small>${CURRENCIES[c]||''}</small></button></li>`).join('')}${only?'':'<li><button type="button" data-o="1">＋ Outra moeda…</button></li>'}</ul>`;
    const ul=$('.fsl',host);$('.fsb',host).onclick=e=>{e.stopPropagation();document.querySelectorAll('.fsl').forEach(u=>u!==ul&&(u.hidden=true));ul.hidden=!ul.hidden};
    ul.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{ul.hidden=true;set(b.dataset.v);draw()});
    const o=$('[data-o]',ul);if(o)o.onclick=()=>{ul.hidden=true;const c=(prompt('Sigla da moeda (3 letras), por exemplo NZD:')||'').trim().toUpperCase();if(/^[A-Z]{3}$/.test(c)){if(!CURRENCIES[c]&&!S.extra.includes(c))S.extra.push(c);save();set(c);draw()}}};
  draw();return draw;
}
addEventListener('click',()=>document.querySelectorAll('.fsl').forEach(u=>u.hidden=true));

/* ---------- Compra ---------- */
const st={buy:'USD',pay:'BRL'};let manualC=false,iofMan=false,edited='Q';
function onPair(){
  manualC=false;iofMan=false;const p=iofDefault(st.buy,st.pay,S.cfg);$('#cp').value=p;
  $('#lq').textContent=`Quantidade (${st.buy})`;$('#lx').textContent=`Taxa (${st.pay})`;$('#li').textContent=`IOF (${st.pay} | %)`;$('#lt').textContent=`Custo total (${st.pay})`;
  $('#chint').textContent=st.buy===st.pay?'':p?`IOF sugerido de ${p}% para esta operação (valor de exemplo: confirme o vigente e ajuste).`:'IOF não se aplica por padrão entre estas moedas; preencha se houver.';
  fillCambio();
}
async function fillCambio(){
  const el=$('#cb'),m=$('#cmsg');if(st.buy===st.pay){m.textContent='Escolha moedas diferentes.';el.value='';return}
  m.textContent='';if(manualC)return;
  const [a,b]=await Promise.all([toBRL(st.buy),toBRL(st.pay)]);
  if(a>0&&b>0){el.value=+(a/b).toFixed(6);m.textContent=`Câmbio de referência: 1 ${st.buy} = ${nf(a/b,4)} ${st.pay} (Banco Central/BCE). Troque pelo câmbio que você realmente obteve.`}
  else{el.value='';m.textContent='Sem cotação de referência para esta moeda: informe o câmbio.'}
  calcCompra();
}
function calcCompra(){
  const c=num('#cb'),x=num('#cx')||0,p=num('#cp')||0,iv=iofMan?num('#ci')||0:null;if(!(c>0))return;
  let r;
  if(edited==='Q'){const q=num('#cq');if(!(q>0)){$('#cT').value='';return}r=cost({qtd:q,cambio:c,taxa:x,iofPct:p,iofVal:iv});$('#cT').value=+r.total.toFixed(2)}
  else{const T=num('#cT');if(!(T>0))return;r=qtyFromTotal({total:T,cambio:c,taxa:x,iofPct:p,iofVal:iv});$('#cq').value=+r.qtd.toFixed(6);r.total=T}
  $('#ci').value=+r.iof.toFixed(2);if(iofMan&&r.base>0)$('#cp').value=+(r.iof/r.base*100).toFixed(4);
  const q=num('#cq');$('#chint').textContent=q>0?`Custo por unidade com taxas: ${nf(r.total/q,4)} ${st.pay}.`:'';
}
$('#cb').oninput=()=>{manualC=true;calcCompra()};$('#cq').oninput=()=>{edited='Q';calcCompra()};$('#cT').oninput=()=>{edited='T';calcCompra()};
$('#cx').oninput=calcCompra;$('#ci').oninput=()=>{iofMan=true;calcCompra()};$('#cp').oninput=()=>{iofMan=false;calcCompra()};
$('#cadd').onclick=async()=>{
  const c=num('#cb'),q=num('#cq'),T=num('#cT'),d=$('#cd').value;
  if(st.buy===st.pay||!(c>0&&q>0&&T>0&&d))return alert('Confira moedas, câmbio, quantidade e data.');
  const pb=await toBRL(st.pay);if(!(pb>0))return alert(`Sem cotação de ${st.pay} em reais para calcular o custo em R$. Use o Real como moeda de pagamento.`);
  S.lots.push({id:Date.now(),date:d,moeda:st.buy,pag:st.pay,cambio:c,qtd:q,taxa:num('#cx')||0,iof:num('#ci')||0,total:T,brl:T*pb});save();
  $('#cq').value=$('#cT').value='';$('#chint').textContent='';renderAll();
};
function renderLotes(){
  $('#lotes').innerHTML=S.lots.length?`<table><tr><th>Data</th><th>Comprou</th><th>Câmbio</th><th>Pagou com</th><th>Taxa</th><th>IOF</th><th>Custo total</th><th>Custo em R$</th><th>R$ por unidade</th><th></th></tr>${[...S.lots].sort((a,b)=>a.date<b.date?1:-1).map(l=>`<tr><td>${dt(l.date)}</td><td>${fl(l.moeda)}<b>${nf(l.qtd,4)} ${l.moeda}</b></td><td>${nf(l.cambio,4)}</td><td>${fl(l.pag)}${l.pag}</td><td>${nf(l.taxa)}</td><td>${nf(l.iof)}</td><td>${nf(l.total)} ${l.pag}</td><td>${R(l.brl)}</td><td>${R(l.brl/l.qtd)}</td><td><button data-del="${l.id}" aria-label="Excluir compra">✕</button></td></tr>`).join('')}</table>`:'<p class="note">Nenhuma compra registrada.</p>';
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(confirm('Excluir esta compra?')){S.lots=S.lots.filter(l=>l.id!=b.dataset.del);save();renderAll()}});
}

/* ---------- Análises entre moedas ---------- */
const anaDefaults=()=>{S.cfg.aIof=S.apay==='BRL'?S.cfg.iofCompra:0;S.cfg.aVIof=S.apay==='BRL'?S.cfg.iofVenda:0};
function anaFields(){$('#at').value=S.cfg.aTaxa;$('#ai').value=S.cfg.aIof;$('#as').value=S.cfg.aVTaxa;$('#aj').value=S.cfg.aVIof}
function chips(){
  $('#cmpsel').innerHTML=codes().filter(c=>c!==S.apay).map(c=>`<label><input type="checkbox" data-c="${c}" ${S.cmp.includes(c)?'checked':''}>${fl(c)}${c}</label>`).join('');
  document.querySelectorAll('[data-c]').forEach(c=>c.onchange=()=>{S.cmp=[...document.querySelectorAll('[data-c]:checked')].map(x=>x.dataset.c);save();renderAnalise()});
}
async function priceSeries(m,pay,days=365){
  const g=async c=>(await getSeries(c,'BRL',days));
  if(pay==='BRL'){const r=await g(m);return{pts:r.points.map(p=>({t:p.t,c:p.c})),agg:r.agg}}
  const P=await g(pay),pp=P.points.map(p=>({t:p.t,c:p.c}));
  if(m==='BRL')return{pts:pp.map(p=>({t:p.t,c:1/p.c})),agg:P.agg};
  const r=await g(m);return{pts:ratio(r.points.map(p=>({t:p.t,c:p.c})),pp),agg:r.agg||P.agg};
}
let ANA=null;
function paintRecebe(){const V=S.recebe;document.querySelectorAll('[data-get]').forEach(td=>{td.innerHTML=V>0&&ANA?`<b>${nf(V/(1+ANA.cost/100)/+td.dataset.x,4)}</b> <small>${td.dataset.get}</small>`:'—'})}
async function renderAnalise(){
  const tp=num('#at')||0,ip=num('#ai')||0,sp=num('#as')||0,sip=num('#aj')||0,pay=S.apay,box=$('#cmp'),list=S.cmp.filter(c=>c!==pay);
  Object.assign(S.cfg,{aTaxa:tp,aIof:ip,aVTaxa:sp,aVIof:sip});save();
  if(list.length<2){box.innerHTML='<p class="note">Marque duas ou mais moedas para comparar.</p>';return}
  box.textContent='Consultando…';const be=breakEven(tp,ip,sp,sip),held=new Map(positions(S.lots,S.vendas).filter(p=>p.units>1e-9).map(p=>[p.moeda,p]));
  const rows=await Promise.all(list.map(async m=>{try{const {pts,agg}=await priceSeries(m,pay),c=pts.map(p=>p.c),k=c.length;if(k<30)throw 0;const x=last(c),h=held.get(m),tb=h?await toBRL(m):null;
    return{m,x,held:!!h,h,d1:(x/c[k-2]-1)*100,d22:(x/c[Math.max(0,k-23)]-1)*100,ano:(x/c[0]-1)*100,pos:!agg&&k>=100?rangePos(c):null,pl:h&&tb>0?(tb/h.avg-1)*100:null}}catch{return{m,err:1}}}));
  const {buy:B,sell:Sl}=pickBest(rows.filter(r=>!r.err)),ff=c=>c?`${fl(c)}<b>${c}</b>`:null;ANA={cost:tp+ip};
  const tip=r=>[r.m===B?'Melhor para comprar':r.m===Sl?'Melhor para vender':'',r.pos==null?'Sem histórico diário suficiente para a faixa de 12 meses':`Posição na faixa de 12 meses: ${nf(r.pos*100,0)}% (0% = mínima, 100% = máxima)`,r.h?`Você tem ${nf(r.h.units,4)} ${r.m} (custo médio ${R(r.h.avg)})${r.pl!=null?`; resultado ${pc(r.pl)} sobre o custo, antes dos custos de venda`:''}`:''].filter(Boolean).join('\n');
  box.innerHTML=`<p>Custo de compra ${nf(tp+ip,2)}% + custo de venda ${nf(sp+sip,2)}%: a cotação precisa subir cerca de <b>${nf(be,2)}%</b> para empatar na ida e na volta.</p>
  <table class="ana"><thead><tr><th class="l">Moeda</th><th>Câmbio (${pay})</th><th class="rp">Recebe por <span class="rvw"><input id="rv" class="rv" type="text" inputmode="decimal" list="rvo" value="${fnum(S.recebe)}" aria-label="Valor a converter em ${pay}"><span class="rvc">${pay}</span></span><datalist id="rvo"><option value="1"><option value="10"><option value="100"><option value="1000"></datalist></th><th>Dia</th><th>~1 mês</th><th>Ano</th></tr></thead><tbody>${rows.map(r=>r.err?`<tr><td class="l" data-l="Moeda">${fl(r.m)}<b>${r.m}</b></td><td colspan="5" class="note">Sem dados nas fontes para este par</td></tr>`:`<tr><td class="l" data-l="Moeda"><span class="fb ${r.m===B?'buy':r.m===Sl?'sell':''}" tabindex="0" data-tip="${tip(r)}" aria-label="${r.m}. ${tip(r).replace(/\n/g,'. ')}">${ff(r.m)}</span></td><td data-l="Câmbio (${pay})">${nf(r.x,4)}</td><td data-l="Recebe" data-get="${r.m}" data-x="${r.x}"></td><td data-l="Dia">${pc(r.d1)}</td><td data-l="~1 mês">${pc(r.d22)}</td><td data-l="Ano">${pc(r.ano)}</td></tr>`).join('')}</tbody></table>
  <p class="sum"><b>Melhor para comprar:</b> ${ff(B)||'nenhuma moeda em região favorável hoje'} &nbsp;·&nbsp; <b>Melhor para vender:</b> ${ff(Sl)||(held.size?'nenhuma das suas moedas em região favorável hoje':'você ainda não tem moedas na carteira')}</p>
  <p class="note">Critério: posição da cotação na faixa dos últimos 12 meses. Comprar fica indicado perto da mínima (até 40% da faixa); vender, perto da máxima (a partir de 60%), só entre as moedas marcadas que você possui. “Ano” é a variação nos últimos 12 meses. É uma leitura do passado, não uma previsão: uma moeda perto da mínima pode continuar caindo. Taxa e IOF são os mesmos para todas as moedas.</p>`;
  const rv=$('#rv'),fit=()=>{rv.style.width=Math.max(2,rv.value.length+1)+'ch'},fix=()=>{const v=pnum(rv.value);if(v>0)S.recebe=v;rv.value=fnum(S.recebe);fit();save();paintRecebe()};
  rv.oninput=e=>{const v=pnum(rv.value);if(v>0){S.recebe=v;paintRecebe()}if(e.inputType==='insertReplacementText')fix();fit()};
  rv.onfocus=()=>{rv.value='';fit()};rv.onblur=fix;rv.onchange=fix;rv.onkeydown=e=>{if(e.key==='Enter')rv.blur()};fit();paintRecebe();if(S.par.cmp)renderParidade();
}
['#at','#ai','#as','#aj'].forEach(i=>$(i).onchange=renderAnalise);

/* ---------- Venda ---------- */
let POS=[];const vs={sell:null,rec:'BRL'};let vManC=false,vIofMan=false,drawSell=()=>{};
async function renderVenda(){
  await Promise.all([...new Set(S.lots.map(l=>l.moeda))].map(ref));
  const P=positions(S.lots,S.vendas);POS=P.filter(p=>p.units>1e-9);
  const fee=(S.cfg.aVTaxa+S.cfg.iofVenda)/100,rows=await Promise.all(POS.map(async p=>({p,r:await toBRL(p.moeda)})));let cst=0,val=0,miss=false;
  for(const {p,r} of rows){cst+=p.cost;r>0?val+=p.units*r*(1-fee):miss=true}
  const real=P.reduce((s,p)=>s+p.real,0),pl=val-cst,has=POS.length&&!miss;
  $('#vstats').innerHTML=`<div class="stat"><span>Investido (posições abertas)</span><b>${R(cst)}</b></div><div class="stat"><span>Valor atual estimado (líquido)</span><b>${has?R(val):'—'}</b></div><div class="stat ${has?pl>=0?'gain':'loss':''}"><span>${has&&pl<0?'Perda':'Lucro'} em aberto</span><b>${has?R(Math.abs(pl)):'—'} <small>${has?pc(pl/cst*100):''}</small></b></div><div class="stat ${real>0?'gain':real<0?'loss':''}"><span>Resultado realizado</span><b>${R(real)}</b></div>`;
  $('#vpos').innerHTML=POS.length?`<table><tr><th>Moeda</th><th>Saldo</th><th>Custo médio (R$)</th><th>Cotação em R$</th><th>Valor líquido</th><th>Resultado</th></tr>${rows.map(({p,r})=>{const v=r>0?p.units*r*(1-fee):null,x=v==null?null:v-p.cost;return`<tr><td>${fl(p.moeda)}<b>${p.moeda}</b></td><td>${nf(p.units,4)}</td><td>${R(p.avg)}</td><td><input class="mini" type="number" step="any" data-h="${p.moeda}" value="${r>0?+r.toFixed(5):''}" aria-label="Cotação de ${p.moeda} em reais"><br><small>${S.hoje[p.moeda]?'digitada (Wise)':'referência BC'}</small></td><td>${v==null?'—':R(v)}</td><td class="${x==null?'':x>=0?'gain':'loss'}">${x==null?'—':`${x>=0?'Lucro':'Perda'} ${R(Math.abs(x))} (${pc(x/p.cost*100)})`}</td></tr>`}).join('')}</table><p class="note">O valor líquido desconta custos de venda estimados (${nf(S.cfg.aVTaxa+S.cfg.iofVenda,2)}%). Digite a cotação da Wise para usar o valor real; apague para voltar à referência.</p>`:'<p class="note">Sem posições abertas: registre uma compra.</p>';
  document.querySelectorAll('[data-h]').forEach(i=>i.onchange=()=>{const v=parseFloat(i.value);v>0?S.hoje[i.dataset.h]={v,t:Date.now()}:delete S.hoje[i.dataset.h];save();vManC=false;renderAll();renderTick()});
  const was=vs.sell;if(!POS.some(p=>p.moeda===vs.sell))vs.sell=POS[0]?.moeda||null;drawSell();
  if(vs.sell!==was||!$('#vq').value)onSellPair();else calcVenda();
}
function onSellPair(){
  vManC=false;vIofMan=false;const p=POS.find(x=>x.moeda===vs.sell);$('#vp').value=vs.rec==='BRL'?S.cfg.iofVenda:0;
  $('#vq').value=p?+p.units.toFixed(6):'';$('#vlq').textContent=`Quantidade (${vs.sell||'—'})`;$('#vlx').textContent=`Taxa (${vs.rec})`;$('#vli').textContent=`IOF (${vs.rec} | %)`;$('#vll').textContent=`Valor líquido a receber (${vs.rec})`;
  fillVCambio();
}
async function fillVCambio(){
  if(!vs.sell){$('#vc').value='';calcVenda();return}
  if(vs.sell===vs.rec){$('#vmsg').textContent='Escolha moedas diferentes.';return}
  if(!vManC){const [a,b]=await Promise.all([toBRL(vs.sell),toBRL(vs.rec)]);if(a>0&&b>0){$('#vc').value=+(a/b).toFixed(6);$('#vmsg').textContent=`Câmbio de referência: 1 ${vs.sell} = ${nf(a/b,4)} ${vs.rec}. Troque pelo câmbio real da venda.`}else{$('#vc').value='';$('#vmsg').textContent='Sem cotação de referência: informe o câmbio.'}}
  calcVenda();
}
async function calcVenda(){
  const out=$('#vout'),pos=POS.find(p=>p.moeda===vs.sell),q=num('#vq'),c=num('#vc'),x=num('#vx')||0,ip=num('#vp')||0,g=num('#vg')||0;
  if(!pos||!(q>0&&c>0)){out.innerHTML='';$('#vl').value='';return}
  if(q>pos.units+1e-9){out.innerHTML=`<p class="warn">Você tem só ${nf(pos.units,4)} ${pos.moeda}.</p>`;return}
  const r=sale({qtd:q,cambio:c,taxa:x,iofPct:ip,iofVal:vIofMan?num('#vi')||0:null});$('#vi').value=+r.iof.toFixed(2);if(vIofMan&&r.base>0)$('#vp').value=+(r.iof/r.base*100).toFixed(4);$('#vl').value=+r.liquido.toFixed(2);
  const tb=await toBRL(vs.rec);if(!(tb>0)){out.innerHTML='<p class="warn">Sem cotação da moeda de recebimento em reais para medir o lucro.</p>';return}
  const cst=q*pos.avg,brl=r.liquido*tb,pl=brl-cst,need=saleRateFor({liquido:cst*(1+g/100)/tb,qtd:q,taxa:x,iofPct:ip,iofVal:vIofMan?num('#vi')||0:null}),dist=(need/c-1)*100;
  out.innerHTML=`<div class="two"><div class="box ${pl>=0?'gain':'loss'}"><h4>Vender agora a este câmbio</h4><p>Você recebe <b class="big">${nf(r.liquido)} ${vs.rec}</b> (${R(brl)})<br>Custo das moedas: ${R(cst)}<br><b>${pl>=0?'Lucro':'Perda'} de ${R(Math.abs(pl))} (${pc(pl/cst*100)})</b></p></div>
  <div class="box"><h4>Meta de ${nf(g,2)}% de lucro</h4><p>Câmbio necessário <b class="big">${nf(need,4)}</b> ${vs.rec} por ${vs.sell}<br>${dist<=0?'Meta já atingida no câmbio atual.':`Faltam ${pc(dist)} em relação ao câmbio atual.`}</p></div></div>
  <button id="vsell">Registrar esta venda</button> <button id="valert">Avisar quando atingir a meta</button>`;
  $('#vsell').onclick=()=>{if(!confirm(`Registrar a venda de ${nf(q,4)} ${vs.sell} por ${nf(r.liquido)} ${vs.rec}?`))return;S.vendas.push({id:Date.now(),date:day(),moeda:vs.sell,rec:vs.rec,cambio:c,qtd:q,taxa:x,iof:r.iof,liquido:r.liquido,brl});vs.sell=null;save();$('#vq').value='';renderAll()};
  $('#valert').onclick=async()=>{S.alertas.push({id:Date.now(),moeda:vs.sell,rec:vs.rec,alvo:+need.toFixed(6),desc:`meta de ${nf(g,2)}%`,ativo:true});save();if('Notification' in window&&Notification.permission==='default')try{await Notification.requestPermission()}catch{}renderAlertas();checkAlertas()};
}
$('#vq').oninput=calcVenda;$('#vx').oninput=calcVenda;$('#vg').oninput=calcVenda;$('#vc').oninput=()=>{vManC=true;calcVenda()};
$('#vi').oninput=()=>{vIofMan=true;calcVenda()};$('#vp').oninput=()=>{vIofMan=false;calcVenda()};
function renderAlertas(){
  $('#alertas').innerHTML=S.alertas.length?`<h4>Avisos de meta</h4><table><tr><th>Par</th><th>Avisar quando chegar a</th><th>Motivo</th><th>Estado</th><th></th></tr>${S.alertas.map(a=>`<tr><td>${fl(a.moeda)}${a.moeda} → ${a.rec}</td><td>${nf(a.alvo,4)}</td><td>${a.desc}</td><td>${a.ativo?'Ativo':'Atingido'}</td><td><button data-ad="${a.id}">Excluir</button></td></tr>`).join('')}</table><p class="note">Conferido a cada 5 minutos com a referência do Banco Central, só com a página aberta.</p>`:'';
  document.querySelectorAll('[data-ad]').forEach(b=>b.onclick=()=>{S.alertas=S.alertas.filter(a=>a.id!=b.dataset.ad);save();renderAlertas()});
}
async function checkAlertas(){
  for(const a of S.alertas.filter(a=>a.ativo)){const [x,y]=await Promise.all([bc(a.moeda),bc(a.rec)]);if(!(x>0&&y>0))continue;
    for(const h of hits([a],a.moeda,a.rec,x/y)){h.ativo=false;notify(`${h.moeda} chegou a ${nf(x/y,4)} ${h.rec} (alvo ${nf(h.alvo,4)}, ${h.desc}).`)}}
  save();renderAlertas();
}

/* ---------- letreiro, backup, início ---------- */
async function renderTick(){
  const L=['USD','EUR','GBP','CHF','CAD','AUD','JPY'];await Promise.all(L.map(ref));const w=Object.entries(S.hoje).map(([m,x])=>`<b>${m}</b> ${nf(x.v,4)}`).join(' · ');
  $('#tick').innerHTML=`<span>Referência Banco Central (PTAX), R$ por unidade · ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>`+L.map(m=>{const v=refs[m]?.v;return`<span><b>${m==='JPY'?'JPY ×100':m}</b> ${v>0?nf(m==='JPY'?v*100:v,4):'—'}</span>`}).join('')+(w?`<span>Wise (digitadas): ${w}</span>`:'');
}
$('#bex').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'investimento-em-moedas-v2',exportadoEm:new Date().toISOString(),lots:S.lots,vendas:S.vendas,alertas:S.alertas,cfg:S.cfg,extra:S.extra},null,1)],{type:'application/json'}));a.download=`moedas-backup-${day()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};
$('#bim').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>5e6)return alert('Arquivo grande demais para um backup.');const r=parseBackup(await f.text());if(r.erro)return alert(r.erro);
  if(!confirm(`Substituir os dados atuais por ${r.dados.lots.length} compras, ${r.dados.vendas.length} vendas e ${r.dados.alertas.length} avisos do arquivo?`))return;Object.assign(S,r.dados,{cfg:{...S.cfg,...r.dados.cfg}});save();anaFields();chips();renderAll();renderAlertas();renderAnalise()};
$('#theme').onclick=()=>{S.theme=S.theme==='dark'?'light':'dark';theme();save()};
const renderAll=()=>{renderLotes();return renderVenda()};
(async()=>{
  const s=await kvGet('v2');if(s)S={...S,...s,cfg:{...S.cfg,...s.cfg}};theme();$('#cd').value=day();
  fsel($('#f-buy'),()=>st.buy,v=>{st.buy=v;onPair()});fsel($('#f-pay'),()=>st.pay,v=>{st.pay=v;onPair()});
  fsel($('#f-apay'),()=>S.apay,v=>{S.apay=v;anaDefaults();anaFields();chips();renderAnalise()});
  drawSell=fsel($('#f-sell'),()=>vs.sell,v=>{vs.sell=v;onSellPair()},()=>POS.map(p=>p.moeda));fsel($('#f-rec'),()=>vs.rec,v=>{vs.rec=v;onSellPair()});
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('service-worker.js').catch(()=>{});
  onPair();anaFields();chips();renderAll();renderAlertas();renderAnalise();initParidade();renderTick();checkAlertas();
  setInterval(()=>{renderTick();checkAlertas()},3e5);
})();

/* ---------- Paridade de moedas (gráfico) ---------- */
const PAL=['#5aa7ff','#3ecf9e','#f0b429','#ff7b7b','#b48cff','#ff8f5a'];
function initParidade(){
  fsel($('#f-pa'),()=>S.par.a,v=>{S.par.a=v;save();renderParidade()});fsel($('#f-pb'),()=>S.par.b,v=>{S.par.b=v;save();renderParidade()});
  $('#pd').value=S.par.dias;$('#pcmp').checked=S.par.cmp;
  $('#pd').onchange=()=>{S.par.dias=+$('#pd').value;save();renderParidade()};$('#pcmp').onchange=()=>{S.par.cmp=$('#pcmp').checked;save();renderParidade()};renderParidade();
}
async function renderParidade(){
  const p=S.par,el=$('#pch');el.textContent='Consultando…';
  try{let series;
    if(p.cmp){const pay=S.apay,ms=S.cmp.filter(c=>c!==pay);if(ms.length<2){el.innerHTML='<p class="note">Marque duas ou mais moedas na análise acima.</p>';return}
      series=(await Promise.all(ms.map(async(m,i)=>{const {pts}=await priceSeries(m,pay,p.dias).catch(()=>({pts:[]}));return{name:m,color:PAL[i%PAL.length],pts:pts.map(q=>({t:q.t,c:q.c/pts[0].c*100}))}}))).filter(s=>s.pts.length)}
    else{if(p.a===p.b){el.innerHTML='<p class="note">Escolha moedas diferentes.</p>';return}const {pts}=await priceSeries(p.a,p.b,p.dias);series=[{name:`${p.a}/${p.b}`,color:PAL[0],pts}]}
    if(!series.length||series.some(s=>s.pts.length<2))throw 0;drawChart(el,series,p.cmp);
  }catch{el.innerHTML='<p class="warn">Não foi possível obter os dados deste par nas fontes (Banco Central/BCE). Tente outro par ou período.</p>'}
}
function drawChart(el,series,norm){
  const W=800,H=320,L=60,Rr=14,T=14,B=30,all=series.flatMap(s=>s.pts),ms=p=>+new Date(p.t),t0=Math.min(...all.map(ms)),t1=Math.max(...all.map(ms));
  let mn=Math.min(...all.map(p=>p.c)),mx=Math.max(...all.map(p=>p.c));const pad=((mx-mn)||mx*.02)*.08;mn-=pad;mx+=pad;
  const X=t=>L+(t-t0)/((t1-t0)||1)*(W-L-Rr),Y=v=>T+(1-(v-mn)/(mx-mn))*(H-T-B),dec=norm?1:mx<1?5:4,fd=t=>new Date(t).toISOString().slice(0,10).split('-').reverse().join('/');
  const grid=[0,1,2,3,4].map(i=>{const v=mn+(mx-mn)*i/4,y=Y(v);return`<line x1="${L}" x2="${W-Rr}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L-6}" y="${y+4}" text-anchor="end" fill="var(--mut)" font-size="11">${nf(v,dec)}</text>`}).join('');
  const xl=[[t0,'start'],[(t0+t1)/2,'middle'],[t1,'end']].map(([t,a])=>`<text x="${X(t)}" y="${H-8}" text-anchor="${a}" fill="var(--mut)" font-size="11">${fd(t)}</text>`).join('');
  const paths=series.map(s=>`<path d="${s.pts.map((p,i)=>`${i?'L':'M'}${X(ms(p)).toFixed(1)},${Y(p.c).toFixed(1)}`).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`).join('');
  const dots=series.map((s,i)=>`<circle id="cd${i}" r="4" fill="${s.color}" visibility="hidden"/>`).join('');
  const sm=series.map(s=>{const a=s.pts[0].c,b=last(s.pts).c,v=(b/a-1)*100;return{...s,a,b,v,mn:Math.min(...s.pts.map(p=>p.c)),mx:Math.max(...s.pts.map(p=>p.c))}});
  el.innerHTML=`<div class="chart"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Gráfico de paridade de moedas">${grid}${xl}${paths}<line id="cx" y1="${T}" y2="${H-B}" stroke="var(--mut)" stroke-dasharray="4 4" visibility="hidden"/>${dots}</svg><div class="ct" hidden></div></div>
  <div class="leg">${sm.map(s=>norm?`<span><span style="color:${s.color}">●</span> ${fl(s.name)}<b>${s.name}</b> ${pc(s.v)}</span>`:`<span><b>${s.name}</b> atual <b>${nf(s.b,dec)}</b></span><span>mínima ${nf(s.mn,dec)}</span><span>máxima ${nf(s.mx,dec)}</span><span>no período <b class="${s.v>=0?'gt':'lt'}">${pc(s.v)}</b></span>`).join('')}</div>`;
  const svg=$('svg',el),ct=$('.ct',el),cx=$('#cx',el),near=(pts,t)=>pts.reduce((b,p)=>Math.abs(ms(p)-t)<Math.abs(ms(b)-t)?p:b,pts[0]);
  const out=()=>{cx.setAttribute('visibility','hidden');ct.hidden=true;series.forEach((_,i)=>$('#cd'+i,el).setAttribute('visibility','hidden'))};
  svg.onpointermove=e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W;if(x<L||x>W-Rr)return out();const t=t0+(x-L)/(W-L-Rr)*(t1-t0);
    cx.setAttribute('x1',x);cx.setAttribute('x2',x);cx.setAttribute('visibility','visible');
    const rows=series.map((s,i)=>{const p=near(s.pts,t),c=$('#cd'+i,el);c.setAttribute('cx',X(ms(p)));c.setAttribute('cy',Y(p.c));c.setAttribute('visibility','visible');return`<span style="color:${s.color}">●</span> ${s.name}: <b>${nf(p.c,dec)}</b>`});
    ct.innerHTML=`<small>${fd(t)}</small><br>${rows.join('<br>')}`;ct.hidden=false;ct.style.left=Math.max(4,Math.min(e.clientX-r.left+12,r.width-ct.offsetWidth-4))+'px'};
  svg.onpointerleave=out;
}
