{
const KEY='megaclipboard.v1',$=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const flat=s=>norm(s).replace(/[\s-]/g,'');
const lines=s=>String(s).split(/\r?\n/).map(clean).filter(Boolean);
// Líneas con formato: código - CLIENTE CALLE - número - piso - depto - localidad
function parse(line){
  const m=clean(line).match(/^(\d+) - (.+)$/),f=(m?m[2]:clean(line)).split(/ -(?= |$)/).map(clean);
  if(f.length<3||!f[0]||!/^(\d+ ?[A-Z]?|S\/?N|KM ?[\d.,]+)?$/i.test(f[1]))return null;
  let loc=f.slice(4).filter(Boolean);
  if(f.length<5&&/^\D{4,}$/.test(f.at(-1)))loc=[f.at(-1)];
  return{code:m?m[1]:'',words:f[0].split(' '),num:f[1]==='0'?'':f[1],loc:loc.join(', ')}}
const VIA=/^(AV|AVDA|AVENIDA|CALLE|RUTA|RN|RP|BV|BVD|BVAR|BLVD|BOULEVARD|PJE|PASAJE|DIAG|DIAGONAL|CNO|CAMINO|AUTOPISTA|COLECTORA)\.?$/;
const FIRMA=/^(SA|SRL|SAS|SACI|SACIF|SACIFIA|SAIC|SCA|SCS|SH|LTDA|LIMITADA)$/;
const TITULO=/^(GRAL|GENERAL|PTE|PRESIDENTE|DR|CNEL|CORONEL|INT|INTENDENTE|ALTE|ALMIRANTE|SAN|SANTA)\.?$/;
// Líneas con etiquetas: Provincia: ... Direccion: ... Localidad: ...
const ETIQ=/(^|\s)(PROVINCIA|PCIA|DIRECCION|DOMICILIO|CALLE|NUMERO|NRO|ALTURA|LOCALIDAD|CIUDAD|PARTIDO|CLIENTE|RAZON SOCIAL|NOMBRE|DESTINATARIO|TELEFONO|TEL|CONTACTO|CP|CODIGO POSTAL|OBSERVACIONES|HORARIO|PISO|DEPTO|DPTO|FECHA|REMITO|PATENTE|CHOFER)\s*:/g;
const IGUAL={PCIA:'PROVINCIA',DOMICILIO:'DIRECCION',CALLE:'DIRECCION',NRO:'NUMERO',ALTURA:'NUMERO',CIUDAD:'LOCALIDAD'};
function labels(line,any){
  const c=clean(line).normalize('NFC'),u=[...c].map(x=>norm(x)[0]||x[0]).join('').replace(/[^\S ]/g,' '),m=[...u.matchAll(ETIQ)];
  if(!m.length)return null;
  const o={};m.forEach((x,i)=>{const k=IGUAL[x[2]]||x[2];if(!(k in o))o[k]=clean([...c].slice(x.index+x[0].length,m[i+1]?.index).join(''))});
  return any||'DIRECCION'in o||'LOCALIDAD'in o||'PROVINCIA'in o?o:null}
const falla=v=>/^#\S/.test(v||''); // #REF!, #N/A y otros errores de Excel
function labelled(o){
  const v=k=>falla(o[k])?'':o[k]||'',dir=clean(v('DIRECCION')+' '+v('NUMERO')),bad=!v('DIRECCION')||['DIRECCION','NUMERO','LOCALIDAD','PROVINCIA'].some(k=>falla(o[k]));
  return{name:[dir,v('LOCALIDAD')||v('PARTIDO'),v('PROVINCIA')].filter(Boolean).join(', ')||'Sin dirección',bad}}
// Une las etiquetas de un mismo destino cuando vienen en renglones separados
function rows(txt){const out=[];let prev=null;
  for(const l of lines(txt)){const o=labels(l,true);if(o&&prev&&!Object.keys(o).some(k=>k in prev)){out[out.length-1]+=' '+l;Object.assign(prev,o)}else{out.push(l);prev=o}}return out}
// Direcciones que ya vienen limpias: calle, número y localidad. Se copian tal cual
const limpia=l=>/^\D.* \d{2,5},? \D+$/.test(l);
// Devuelve en qué palabra empieza la calle y si es seguro o hay que confirmarlo
function streetAt(p){
  const w=p.words.map(norm),all=w.join(' ')+' ';
  const known=S.names.filter(n=>n.code===p.code&&all.startsWith(n.name+' ')).sort((a,b)=>b.name.length-a.name.length)[0];
  if(known){const k=known.name.split(' ').length;if(k<w.length)return[k,true]}
  let from=0;w.forEach((x,i)=>{const j=x.replace(/\./g,'');if(FIRMA.test(j))from=i+1;else if(i&&/^(S A|S R L)$/.test(w.slice(i-1,i+1).join(' ').replace(/\./g,'')))from=i+1});
  if(from>=w.length)return[w.length-1,false];
  const via=w.findIndex((x,i)=>i>=from&&i<w.length-1&&VIA.test(x));
  if(via>=0)return[via,true];
  if(from)return[from,true];
  if(w.length===1)return[0,true];
  const tit=w.findIndex((x,i)=>i>0&&i<w.length-1&&TITULO.test(x));if(tit>0)return[tit,false];
  const ini=w.findLastIndex((x,i)=>i<w.length-1&&/^[A-Z]\.$/.test(x));
  return[ini>0?ini+1:w.length-1,false]}
const address=(p,at)=>clean(p.words.slice(at).join(' ')+' '+p.num)+(p.loc?', '+p.loc:'');
const trip=()=>({id:uid(),plate:'',draft:'',items:[]});
const num=v=>Number.isFinite(+v)?+v:0;
// Todo lo que entra (guardado o respaldo) pasa por acá
const tidyTrip=t=>({id:clean(t?.id)||uid(),plate:clean(t?.plate).slice(0,10),draft:String(t?.draft??''),at:num(t?.at),
  items:(Array.isArray(t?.items)?t.items:[]).filter(i=>clean(i?.name)).map(i=>({id:clean(i.id)||uid(),name:clean(i.name),done:num(i.done),sug:clean(i.sug),addr:!!i.addr,bad:!!i.bad,raw:clean(i.raw),doubt:!!i.doubt&&!!parse(i.raw)}))});
const tidy=d=>({v:2,names:(Array.isArray(d?.names)?d.names:[]).filter(x=>clean(x?.name)).map(x=>({code:clean(x.code),name:norm(x.name)})),trips:(Array.isArray(d?.trips)?d.trips:[]).map(tidyTrip),hist:(Array.isArray(d?.hist)?d.hist:[]).map(tidyTrip),
  clients:(Array.isArray(d?.clients)?d.clients:[]).filter(c=>clean(c?.name)).map(c=>({name:clean(c.name),n:num(c.n),own:!!c.own})),
  fmt:['d','cp','pc','c-p','tab','x'].includes(d?.fmt)&&(d.v||d.fmt!=='cp')?d.fmt:'d',fmtx:String(d?.fmtx??'{cliente} {patente}')});
let S,stored=true,undo=null,timer,editing='',renaming='',open=new Set(),shown=50;

const read=()=>{try{const r=localStorage.getItem(KEY);return r?tidy(JSON.parse(r)):null}catch{return null}};
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));stored=true}catch{stored=false}$('nosave').hidden=stored};
const save=()=>{undo=null;$('toast').querySelector('button').hidden=true;persist()};
function toast(msg,back){undo=back||null;const t=$('toast');t.firstElementChild.textContent=msg;t.querySelector('button').hidden=!back;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{t.hidden=true;undo=null},back?9000:4500)}
// Cambio con opción de deshacer
function change(fn,msg){const back=JSON.stringify(S);const r=fn();persist();render();const m=typeof msg==='function'?msg(r):msg;if(m)toast(m,back);else save()}

const TPL={d:'{cliente}',cp:'{cliente} {patente}',pc:'{patente} {cliente}','c-p':'{cliente} - {patente}',tab:'{patente}\t{cliente}'};
function text(name,plate){
  if(!plate&&S.fmt!=='tab'&&S.fmt!=='x')return name;
  return (S.fmt==='x'?S.fmtx:TPL[S.fmt]).replace(/\{(cliente|patente)\}/gi,(_,k)=>k.toLowerCase()==='cliente'?name:plate).replace(/^ +| +$/g,'')}
async function copy(s){
  try{await navigator.clipboard.writeText(s);return true}catch{}
  const a=document.activeElement,t=document.createElement('textarea');t.value=s;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();a?.focus?.();return ok}

const PLATES=/^([A-Z]{3}\d{3}|[A-Z]{2}\d{3}[A-Z]{2}|\d{3}[A-Z]{3}|[A-Z]\d{3}[A-Z]{3})$/;
const usesPlate=()=>/\{patente\}/i.test(S.fmt==='x'?S.fmtx:TPL[S.fmt]);
function plateHint(t){const p=flat(t.plate);if(!p)return t.items.length&&usesPlate()?'Falta la patente: se copia solo el cliente.':'';
  if(S.trips.some(o=>o!==t&&flat(o.plate)===p))return'Esta patente está en otro viaje en curso.';
  return PLATES.test(p)?'':'Revisá la patente: no coincide con un formato argentino.'}
const hints=()=>S.trips.forEach(t=>{const e=$('h-'+t.id);if(e){e.textContent=plateHint(t);e.hidden=!e.textContent}});

function lev(a,b,max){if(Math.abs(a.length-b.length)>max)return 99;let p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]}
const trusted=c=>c.own||c.n>1;
function suggest(name){const k=norm(name),dig=k.replace(/\D/g,'');if(k.length<4)return'';
  const mine=S.clients.find(c=>norm(c.name)===k);if(mine&&trusted(mine))return'';
  let best='',bd=Math.max(1,Math.floor(k.length*.15))+1;
  // Los números tienen que coincidir: "Sucursal 1" y "Sucursal 2" no son un error
  for(const c of S.clients)if(trusted(c)){const o=norm(c.name);if(o===k||o.replace(/\D/g,'')!==dig)continue;const d=lev(k,o,bd-1);if(d<bd){bd=d;best=c.name}}
  return best}
function item(line){const o=labels(line);if(o)return{id:uid(),...labelled(o),done:0,sug:'',addr:true,raw:'',doubt:false};
  const p=parse(line);if(!p&&limpia(line))return{id:uid(),name:line,done:0,sug:'',addr:true,raw:'',doubt:false};if(!p)return{id:uid(),name:line,done:0,sug:suggest(line)};
  const[at,sure]=streetAt(p);return{id:uid(),name:address(p,at),done:0,sug:'',addr:true,raw:line,doubt:!sure}}
function picker(i){const p=parse(i.raw);if(!p)return'';const at=streetAt(p)[0];
  return`<div class="pick">${p.words.map((w,n)=>`<button data-a="pick1" data-n="${n}" ${n===at?'class="main"':''}>${esc(w)}</button>`).join('')}</div>`}
function learn(name){const k=norm(name),c=S.clients.find(c=>norm(c.name)===k);if(c)c.n++;else S.clients.push({name,n:1,own:false})}
const find=el=>{const t=S.trips.find(t=>t.id===el.closest('[data-t]')?.dataset.t);return[t,t?.items.find(i=>i.id===el.closest('[data-i]')?.dataset.i)]};
const slot=t=>{const i=S.trips.findIndex(x=>!x.plate&&!x.items.length&&!x.draft.trim());i<0?S.trips.push(t):S.trips.splice(i,1,t)};
const say=(n,a,b)=>n+' '+(n===1?a:b);

const I={copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4H5v16h14V4h-4M9 2.5h6v4H9z"/></svg>',ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m4 13 5 5L20 6"/></svg>',pen:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m4 20 1-5L16 4l4 4L9 19z"/></svg>'};
function itemHTML(i,dup){
  if(editing===i.id)return`<li data-i="${esc(i.id)}"><div class="edit"><input id="e-${esc(i.id)}" value="${esc(i.name)}" list="dl" aria-label="Nombre del destino" autocomplete="off">${i.raw?`<div class="mut">O tocá la palabra donde empieza la calle:${picker(i)}</div>`:''}<div class="row"><button class="main" data-a="iok">Guardar</button>${i.done?'<button data-a="iundone">Desmarcar</button>':''}<button data-a="idel">Quitar</button><button class="txt" data-a="icancel">Cancelar</button></div></div></li>`;
  return`<li data-i="${esc(i.id)}" class="${i.done?'done':''}"><div class="it"><button class="cp" id="c-${esc(i.id)}" data-a="copy" aria-label="Copiar ${esc(i.name)}${i.done?', ya copiado':''}">${i.done?I.ok:I.copy}<span>${esc(i.name)}${dup?'<span class="dup">Repetido en este viaje</span>':''}</span></button><button class="ed" data-a="iedit" aria-label="Editar ${esc(i.name)}">${I.pen}</button></div>${i.bad?`<div class="warn">Faltan datos o vinieron con error de Excel, como #REF!. Completá la dirección con el lápiz.</div>`:''}${i.doubt?`<div class="warn">¿Dónde empieza la dirección? Tocá la primera palabra de la calle.${picker(i)}</div>`:''}${i.sug&&!i.done?`<div class="warn">¿Es <b>${esc(i.sug)}</b>?<div class="row" style="margin-top:6px"><button data-a="sugok">Corregir</button><button class="txt" data-a="sugno">Dejar como está</button></div></div>`:''}</li>`}
function tripHTML(t,n){
  const N=t.items.length,d=t.items.filter(i=>i.done).length,nx=t.items.find(i=>!i.done),seen={},id=esc(t.id);
  t.items.forEach(i=>{const k='k'+norm(i.name);seen[k]=(seen[k]||0)+1});
  return`<article class="trip" data-t="${id}" aria-label="Viaje ${n+1}"><div class="top"><h3>Viaje ${n+1}</h3><button class="txt" data-a="tdel" aria-label="Quitar viaje ${n+1}">Quitar</button></div>
<label class="plate"><span>Patente</span><input id="p-${id}" data-f="plate" value="${esc(t.plate)}" maxlength="10" placeholder="AA 000 AA" autocomplete="off" spellcheck="false"></label>
<p class="warn" id="h-${id}" role="status" hidden></p>
${N?`${nx?`<button class="main next" id="n-${id}" data-a="next"><small>${nx.bad?'Falta completar la dirección':nx.doubt?'Falta confirmar la dirección':'Copiar siguiente'}</small><b>${esc(nx.name)}</b></button>`:`<button class="main next" id="n-${id}" data-a="arch"><small>Todos los destinos copiados</small><b>Pasar al historial</b></button>`}
<div><div class="prog ${d===N?'full':''}"><i style="width:${d/N*100}%"></i></div><p class="mut" style="margin-top:4px">${d} de ${N} copiados</p></div>
<ul class="items">${t.items.map(i=>itemHTML(i,seen['k'+norm(i.name)]>1)).join('')}</ul>
<div class="row" style="flex-wrap:nowrap"><input id="a-${id}" data-f="add" list="dl" placeholder="Agregar destino" aria-label="Agregar destino" autocomplete="off"><button data-a="iadd" style="flex:none">Agregar</button></div>
${nx?'<button data-a="arch">Terminar y pasar al historial</button>':''}`
:`<textarea id="d-${id}" data-f="draft" rows="6" aria-label="Destinos del reparto" placeholder="Pegá los destinos del reparto, uno por línea">${esc(t.draft)}</textarea><button class="main" data-a="load">Cargar destinos</button>`}</article>`}

const pad=n=>String(n).padStart(2,'0'),day=ms=>{const d=new Date(ms);return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const when=ms=>{if(!ms)return'Sin fecha';const d=new Date(ms);return`${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
function renderHist(){
  const q=norm($('hq').value),f=flat(q),a=$('hd').value,b=$('hh').value;
  const r=S.hist.filter(t=>(!q||(f&&flat(t.plate).includes(f))||t.items.some(i=>norm(i.name).includes(q)))&&(!a||day(t.at)>=a)&&(!b||day(t.at)<=b));
  $('hn').textContent=S.hist.length?`${say(r.length,'viaje','viajes')}${r.length<S.hist.length?' de '+S.hist.length:''}`:'';
  $('hist').innerHTML=r.slice(0,shown).map(t=>{const d=t.items.filter(i=>i.done).length;return`<details data-t="${esc(t.id)}" ${open.has(t.id)?'open':''}><summary><span class="mini">${esc(t.plate||'Sin patente')}</span><span>${when(t.at)}</span><span class="mut">${d} de ${t.items.length} copiados</span></summary><div class="in"><ol>${t.items.map(i=>`<li>${esc(i.name)}${i.done?'':' <span class="mut">(sin copiar)</span>'}</li>`).join('')}</ol><div class="row"><button data-a="hrep">Repetir viaje</button><button data-a="hopen">Volver a en curso</button><button class="txt" data-a="hdel">Eliminar</button></div></div></details>`}).join('')
  +(r.length>shown?'<div class="empty"><button data-a="hmore">Ver más</button></div>':'')
  ||`<p class="empty mut">${S.hist.length?'Ningún viaje coincide con la búsqueda.':'Todavía no hay viajes. Cuando termines uno, lo vas a encontrar acá.'}</p>`}
function renderClients(){
  const q=norm($('cq').value),r=S.clients.map((c,i)=>[c,i]).filter(([c])=>!q||norm(c.name).includes(q)).sort((a,b)=>b[0].n-a[0].n||a[0].name.localeCompare(b[0].name,'es'));
  $('cn').textContent=S.clients.length?say(r.length,'cliente','clientes')+(r.length>200?', se muestran 200. Buscá para ver el resto':''):'';
  $('clist').innerHTML=r.slice(0,200).map(([c])=>{const k=norm(c.name);return renaming===k?`<div class="cl" data-c="${esc(k)}"><input id="crn" value="${esc(c.name)}" aria-label="Nombre del cliente" autocomplete="off"><button class="main" data-a="cok">Guardar</button></div>`:`<div class="cl" data-c="${esc(k)}"><b>${esc(c.name)}</b><span class="mut">${say(c.n,'vez','veces')}</span><button class="ed" data-a="cedit" aria-label="Editar ${esc(c.name)}">${I.pen}</button><button class="txt" data-a="cdel" aria-label="Quitar ${esc(c.name)}">Quitar</button></div>`}).join('')
  ||`<p class="empty mut">${S.clients.length?'Ningún cliente coincide con la búsqueda.':'Todavía no hay clientes. Copiá un destino o cargá una lista.'}</p>`}
function preview(){$('fmtxw').hidden=S.fmt!=='x';$('prev').textContent='Se copia así: '+text('CLIENTE EJEMPLO','AA000AA').replace('\t',' | ')+(S.fmt==='x'&&!/\{cliente\}/i.test(S.fmtx)?' (falta {cliente})':'')}
function render(){
  const a=document.activeElement,id=a?.id,sel=a?.matches?.('input:not([type=date]),textarea')?[a.selectionStart,a.selectionEnd]:null;
  const adds={};document.querySelectorAll('[data-f=add]').forEach(e=>{if(e.value)adds[e.id]=e.value});
  if(!S.trips.length)S.trips.push(trip());
  $('board').innerHTML=S.trips.map(tripHTML).join('');
  for(const k in adds)if($(k))$(k).value=adds[k];
  $('fmt').value=S.fmt;if(a!==$('fmtx'))$('fmtx').value=S.fmtx;
  $('dl').innerHTML=[...S.clients].sort((a,b)=>b.n-a.n).slice(0,300).map(c=>`<option value="${esc(c.name)}">`).join('');
  preview();hints();renderHist();renderClients();
  if(id&&$(id)&&$(id)!==document.activeElement){$(id).focus({preventScroll:true});if(sel)try{$(id).setSelectionRange(...sel)}catch{}}}

async function doCopy(t,i){
  if(i.bad){A.iedit($('c-'+i.id));toast('Falta la dirección o vino con error. Escribila y guardá.');return}
  if(i.doubt){toast('Primero marcá dónde empieza la dirección.');document.querySelector(`[data-i="${CSS.escape(i.id)}"] .pick .main`)?.focus();return}
  const s=text(i.name,clean(t.plate));
  if(!s.trim())return toast('El formato personalizado está vacío. Agregá {cliente} o {patente}.');
  if(!await copy(s))return toast('El navegador no dejó copiar. El destino sigue pendiente: probá de nuevo.');
  change(()=>{const x=S.trips.find(y=>y.id===t.id)?.items.find(y=>y.id===i.id);if(x){if(!x.done&&!x.addr)learn(x.name);x.done=Date.now()}},'Copiado: '+s.replace('\t',' | '))}
function addItems(t,arr){if(!arr.length)return toast('Escribí o pegá al menos un destino.');change(()=>{t.items.push(...arr.map(item));t.draft=''},say(arr.length,'destino cargado','destinos cargados'))}
function addFrom(t){const e=$('a-'+t.id),l=rows(e.value);if(l.length)e.value='';addItems(t,l);$('a-'+t.id)?.focus()}
function saveItem(t,i){const v=clean($('e-'+i.id).value);if(!v)return toast('El destino necesita un nombre.');editing='';change(()=>{i.doubt=i.bad=false;if(v!==i.name){i.name=v;i.sug=i.addr?'':suggest(v)}},'Destino guardado');$('c-'+i.id)?.focus()}
function saveClient(k){const v=clean($('crn').value);if(!v)return toast('El cliente necesita un nombre.');renaming='';
  change(()=>{const c=S.clients.find(c=>norm(c.name)===k),o=S.clients.find(x=>x!==c&&norm(x.name)===norm(v));if(!c)return;if(o){o.n+=c.n;o.own=true;o.name=v;S.clients.splice(S.clients.indexOf(c),1)}else{c.name=v;c.own=true}return o},o=>o?'Unimos los dos clientes':'Cliente guardado')}
async function backup(){
  const data=JSON.stringify(S,null,1),filename=`megaclipboard-respaldo-${day(Date.now())}.json`;
  if(window.claude?.use){const d=await claude.use('downloads');if(!d)return toast('Esta vista no permite descargar. Abrí la página en el navegador.');
    try{await d.save({filename,data});toast('Respaldo descargado')}catch(e){if(e?.code!=='declined')toast('No pudimos descargar el respaldo. Probá de nuevo.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast('Respaldo descargado')}

const A={
 new(){change(()=>S.trips.push(trip()));$('p-'+S.trips.at(-1).id).focus()},
 load(el){const[t]=find(el);addItems(t,rows(t.draft));if(t.items.length)$((t.plate?'n-':'p-')+t.id)?.focus()},
 iadd(el){addFrom(find(el)[0])},
 copy(el){doCopy(...find(el))},
 next(el){const[t]=find(el);doCopy(t,t.items.find(i=>!i.done))},
 tdel(el){const[t]=find(el),full=t.plate||t.items.length||t.draft;change(()=>{S.trips.splice(S.trips.indexOf(t),1)},full?'Viaje quitado':'')},
 arch(el){const[t]=find(el),p=t.items.filter(i=>!i.done).length;change(()=>{S.trips.splice(S.trips.indexOf(t),1,trip());S.hist.unshift({...t,items:t.items.map(i=>i.doubt?i:{...i,raw:''}),at:Date.now()})},'Viaje en el historial'+(p?`, con ${say(p,'destino','destinos')} sin copiar`:''))},
 iedit(el){editing=find(el)[1].id;render();$('e-'+editing).select()},
 icancel(){const i=editing;editing='';render();$('c-'+i)?.focus()},
 iok(el){saveItem(...find(el))},
 pick1(el){const[t,i]=find(el),p=parse(i.raw),n=+el.dataset.n;editing='';
  change(()=>{const all=norm(p.words.join(' '))+' ';S.names=S.names.filter(x=>!(x.code===p.code&&all.startsWith(x.name+' ')));
   if(n)S.names.push({code:p.code,name:norm(p.words.slice(0,n).join(' '))});
   i.name=address(p,n);i.doubt=false;let k=0;
   for(const o of S.trips.flatMap(x=>x.items))if(o.doubt){const q=parse(o.raw),[at,ok]=streetAt(q);if(ok){o.name=address(q,at);o.doubt=false;k++}}return k},
   k=>'Dirección confirmada'+(k?`, y ${say(k,'otra igual','otras iguales')}`:''));$('n-'+t.id)?.focus()},
 iundone(el){const i=find(el)[1];editing='';change(()=>{i.done=0},'Destino pendiente otra vez')},
 idel(el){const[t,i]=find(el);editing='';change(()=>{t.items.splice(t.items.indexOf(i),1)},'Destino quitado')},
 sugok(el){const i=find(el)[1];change(()=>{i.name=i.sug;i.sug=''},'Nombre corregido');$('c-'+i.id)?.focus()},
 sugno(el){const i=find(el)[1];change(()=>{i.sug=''});$('c-'+i.id)?.focus()},
 hclear(){$('hq').value=$('hd').value=$('hh').value='';shown=50;renderHist()},
 hmore(){shown+=50;renderHist()},
 hrep(el){const h=hget(el);change(()=>slot({...trip(),plate:h.plate,items:h.items.map(i=>i.doubt?item(i.raw):i.addr?{...i,id:uid(),done:0}:item(i.name))}),'Viaje repetido, con todo pendiente');location.hash='viajes'},
 hopen(el){const h=hget(el);change(()=>{S.hist.splice(S.hist.indexOf(h),1);slot(h)},'Viaje en curso otra vez');location.hash='viajes'},
 hdel(el){const h=hget(el);change(()=>{S.hist.splice(S.hist.indexOf(h),1)},'Viaje eliminado del historial')},
 hwipe(){const n=S.hist.length;if(!n)return toast('El historial ya está vacío.');change(()=>{S.hist=[]},'Historial vacío: '+say(n,'viaje eliminado','viajes eliminados'))},
 save:backup,pick(){$('bfile').click()},
 cadd(){const l=lines($('cadd').value);if(!l.length)return toast('Pegá al menos un cliente.');$('cadd').value='';change(()=>{let n=0;for(const v of l){const c=S.clients.find(c=>norm(c.name)===norm(v));if(c)c.own=true;else{S.clients.push({name:v,n:0,own:true});n++}}return n},n=>n?say(n,'cliente agregado','clientes agregados'):'Esos clientes ya estaban en la lista')},
 cedit(el){renaming=el.closest('[data-c]').dataset.c;renderClients();$('crn').select()},
 cok(el){saveClient(el.closest('[data-c]').dataset.c)},
 cdel(el){const k=el.closest('[data-c]').dataset.c;change(()=>{S.clients=S.clients.filter(c=>norm(c.name)!==k)},'Cliente quitado')},
 undo(){if(!undo)return;S=tidy(JSON.parse(undo));editing=renaming='';save();render();toast('Listo, volvimos atrás')}
};
const hget=el=>S.hist.find(t=>t.id===el.closest('[data-t]').dataset.t);
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b)});
document.addEventListener('input',e=>{const el=e.target,f=el.dataset.f;
  if(f==='plate'){const p=el.selectionStart;el.value=el.value.toUpperCase();el.setSelectionRange(p,p);find(el)[0].plate=el.value;hints();save()}
  else if(f==='draft'){find(el)[0].draft=el.value;save()}
  else if(el.id==='fmtx'){S.fmtx=el.value;preview();hints();save()}
  else if(['hq','hd','hh'].includes(el.id)){shown=50;renderHist()}
  else if(el.id==='cq')renderClients()});
document.addEventListener('paste',e=>{const el=e.target;if(el.dataset?.f!=='add')return;const l=lines(e.clipboardData.getData('text'));if(l.length>1){e.preventDefault();const[t]=find(el);addItems(t,rows(e.clipboardData.getData('text')))}});
document.addEventListener('keydown',e=>{const el=e.target;if(e.isComposing)return;
  if(e.key==='Enter'){if(el.dataset.f==='add'){e.preventDefault();addFrom(find(el)[0])}else if(el.id===('e-'+editing)&&editing)saveItem(...find(el));else if(el.id==='crn')saveClient(el.closest('[data-c]').dataset.c);
    else if(el.dataset.f==='plate')($('d-'+find(el)[0].id)||$('n-'+find(el)[0].id))?.focus();
    else if(el.dataset.f==='draft'&&(e.ctrlKey||e.metaKey)){e.preventDefault();A.load(el)}}
  else if(e.key==='Escape'){if(editing)A.icancel();else if(renaming){renaming='';renderClients()}}});
$('fmt').addEventListener('change',e=>{S.fmt=e.target.value;save();preview();hints()});
$('hist').addEventListener('toggle',e=>{const i=e.target.dataset?.t;if(i)e.target.open?open.add(i):open.delete(i)},true);
$('bfile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const d=JSON.parse(await f.text());if(!Array.isArray(d?.trips)||!Array.isArray(d?.hist))throw 0;change(()=>{S=tidy(d)},'Respaldo restaurado: '+say(d.hist.length,'viaje','viajes')+' en el historial')}catch{toast('Ese archivo no es un respaldo de MegaClipboard.')}});
// Dos pestañas abiertas muestran lo mismo
addEventListener('storage',e=>{if(e.key===KEY){const n=read();if(n){S=n;undo=null;$('toast').hidden=true;render()}}});
function route(){const h=['viajes','historial','clientes'].includes(location.hash.slice(1))?location.hash.slice(1):'viajes';
  for(const v of['viajes','historial','clientes'])$('v-'+v).hidden=v!==h;
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});
function start(d){S=read()||(d?.trips?tidy(d):tidy({trips:[trip(),trip(),trip(),trip()]}));persist();route();render()}
const hot=window.claude?.hot;hot?.snapshot?.(()=>S);hot?.ready?hot.ready(start):start(hot?.data);
}
