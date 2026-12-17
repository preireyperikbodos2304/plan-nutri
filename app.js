"use strict";
// Plan Leire — PWA. Los datos del plan vienen de plan.json; los registros se guardan en este móvil (localStorage + IndexedDB para fotos).
let TARGET,DISHES,WEEK,MENU_OVR,MEAL_TIMES,SUPPS,SESS,LEVELS,CINTA_PROT,ASMA,EV,REWARDS,QUOTES,PRESETS;
const MEAL_NAMES={desayuno:"Desayuno",comida:"Comida",merienda:"Merienda",cena:"Cena"};
const LS_DATA="planLeire.data.v1",LS_PLAN="planLeire.plan.v1";
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const pd=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
let TODAY=ymd(new Date());
const fmtL=s=>pd(s).toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"});
const fmtS=s=>pd(s).toLocaleDateString("es-ES",{weekday:"short",day:"numeric",month:"short"});
const r1=n=>Math.round(n*10)/10;
const COL={gym:"var(--gym)",casa:"var(--gym)",cardio:"var(--gym)",run:"var(--gym)",paseo:"#dcb3b6",pasos:"#dcb3b6",uni:"#b3a395",examen:"var(--exam)",viaje:"var(--trip)",pesaje:"#b3a395",revision:"var(--acc)",food:"var(--food)",supp:"var(--supp)",otro:"var(--sup)",fiesta:"var(--acc)"};
const TRAIN=["gym","casa","cardio","run","paseo","pasos"];
const S={days:{},wlog:{},events:{},menu:{},media:{},dishes:{},cfg:{}};
let view=(location.hash||"#hoy").slice(1);if(!["hoy","calendario","comidas","entrenos","reto"].includes(view))view="hoy";
let selDay=TODAY<"2026-12-14"?"2026-12-14":TODAY,foodDay=selDay,calM=pd(selDay);calM.setDate(1);

// ---------- almacenamiento local ----------
function loadData(){try{const d=JSON.parse(localStorage.getItem(LS_DATA)||"{}");for(const k of Object.keys(S))if(d[k]&&typeof d[k]==="object")S[k]=d[k]}catch(e){}}
let saveT=null;
function saveNow(){try{localStorage.setItem(LS_DATA,JSON.stringify(S))}catch(e){toast("No se ha podido guardar: el móvil no tiene espacio")}}
function put(){clearTimeout(saveT);saveT=setTimeout(saveNow,150);if(typeof scheduleSync==="function")scheduleSync()}
addEventListener("pagehide",saveNow);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){saveNow();if(syncT){clearTimeout(syncT);syncT=null;syncNow()}}});
// Fotos en IndexedDB
const URLS={};let idb=null;
function openIDB(){return new Promise(res=>{try{const r=indexedDB.open("planLeire",1);r.onupgradeneeded=()=>r.result.createObjectStore("photos");r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}})}
function idbPut(id,blob){return new Promise((res,rej)=>{const t=idb.transaction("photos","readwrite");t.objectStore("photos").put(blob,id);t.oncomplete=res;t.onerror=()=>rej(t.error)})}
function idbAll(){return new Promise(res=>{if(!idb)return res([]);const out=[];const t=idb.transaction("photos");const c=t.objectStore("photos").openCursor();c.onsuccess=()=>{const cur=c.result;if(cur){out.push([cur.key,cur.value]);cur.continue()}else res(out)};c.onerror=()=>res(out)})}
async function shrink(file){try{const bmp=await createImageBitmap(file,{imageOrientation:"from-image"});const m=1000,s=Math.min(1,m/Math.max(bmp.width,bmp.height));const c=document.createElement("canvas");c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),"image/jpeg",0.8))}catch(e){return file}}
async function upload(file){if(!idb){toast("Las fotos no están disponibles en este navegador");return null}try{const b=await shrink(file);const id="f"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);await idbPut(id,b);URLS[id]=URL.createObjectURL(b);return id}catch(e){toast("No se ha podido guardar la foto");return null}}

// ---------- datos derivados ----------
const dish=id=>S.dishes[id]||DISHES[id]||{n:id,ing:[],rec:""};
const tot=ing=>ing.reduce((a,i)=>[a[0]+(+i[2]||0),a[1]+(+i[3]||0),a[2]+(+i[4]||0),a[3]+(+i[5]||0)],[0,0,0,0]);
const dtot=id=>tot(dish(id).ing||[]);
const supps=()=>{const base=S.cfg.supps||SUPPS,tm=S.cfg.suppTimes||{},nm=S.cfg.suppNames||{};return base.map(s=>Object.assign({},s,tm[s.k]?{t:tm[s.k]}:{},nm[s.k]?{n:nm[s.k]}:{}))};
const target=()=>Object.assign({},TARGET,S.cfg.target||{});
function mealsFor(date){const w=WEEK[pd(date).getDay()]||{},o=MENU_OVR[date]||{},m=S.menu[date]||{};const r={};for(const k of ["desayuno","comida","merienda","cena"])r[k]=m[k]||o[k]||w[k]||"desayuno";r.fiesta=m.fiesta||o.fiesta||"";r.viaje=o.viaje||"";return r}
function mealTime(date,k){const mt=Object.assign({},MEAL_TIMES,S.cfg.mealTimes||{});const dw=pd(date).getDay();if(date<="2026-12-18"){if(k==="comida"&&dw>=2&&dw<=4)return "13:30";if(k==="desayuno"&&dw===3)return "07:30"}return mt[k]}
function evTitle(e){if(e.title&&!(e.type==="gym"||e.type==="casa"))return e.title;if(e.type==="gym"||e.type==="casa")return (SESS[e.sess]||{}).n||e.title||"Entreno";if(e.type==="cardio")return "Cardio: caminar-correr + core · Nivel "+e.level;if(e.type==="run")return "Caminar-correr · Nivel "+e.level;return e.title||""}
function allEvents(){const out={};for(const [id,date,time,dur,type,x] of EV){const e={id,date,time,dur,type};if(type==="gym"||type==="casa")e.sess=x;else if(type==="cardio"||type==="run")e.level=x;else e.title=x;out[id]=e}for(const [id,o] of Object.entries(S.events))out[id]=Object.assign({},out[id]||{},o,{id});return Object.values(out).filter(e=>!e.deleted&&e.date)}
function eventsOn(date){return allEvents().filter(e=>e.date===date)}
function agenda(date){const it=[];for(const s of supps())it.push({t:s.t,type:"supp",s});const m=mealsFor(date);for(const k of ["desayuno","comida","merienda","cena"])it.push({t:mealTime(date,k),type:"food",k,id:m[k],fiesta:m.fiesta});for(const e of eventsOn(date))it.push({t:e.time||"00:00",type:e.type,e});return it.sort((a,b)=>a.t.localeCompare(b.t)||(a.type==="supp")-(b.type==="supp"))}
function fzNote(d){if(d<="2026-12-18")return "3 series (4 en el primer ejercicio). Te sobran 3 repeticiones: aprende bien la técnica.";if(d<"2027-01-18")return "Te sobran 2 repeticiones.";if(d<"2027-01-25")return "Te sobran 2 repeticiones. Sube el peso si completas el máximo de repeticiones.";return "4 series en los 2 primeros ejercicios. Te sobran 1-2 repeticiones."}
const cintaMin=d=>d<="2026-12-18"?15:d<"2027-01-25"?20:25;
function lastKg(key,before){let best=null;for(const w of Object.values(S.wlog)){const x=w.ex&&w.ex[key];if(x&&x.kg!==undefined&&x.kg!==""&&w.date<=before&&(!best||w.date>best.d))best={d:w.date,kg:x.kg}}return best?best.kg:null}
function eaten(date){const d=S.days[date]||{},m=mealsFor(date),mm=d.meals||{};let a=[0,0,0,0];for(const k of ["desayuno","comida","merienda","cena"]){const x=mm[k];if(!x)continue;const t=x.st==="plan"?dtot(m[k]):x.st==="otro"?tot((x.items||[]).map(i=>[i.n,"",i.kcal,i.p,i.c,i.f])):[0,0,0,0];a=a.map((v,i)=>v+t[i])}for(const i of d.extra||[])a=[a[0]+(+i.kcal||0),a[1]+(+i.p||0),a[2]+(+i.c||0),a[3]+(+i.f||0)];return a}
function planned(date){const m=mealsFor(date);return ["desayuno","comida","merienda","cena"].map(k=>dtot(m[k])).reduce((a,b)=>a.map((v,i)=>v+b[i]),[0,0,0,0])}
function wlogsOn(date){return Object.values(S.wlog).filter(w=>w.date===date)}
function points(date){const d=S.days[date]||{};let L=0,E=0,B=0;for(const x of Object.values(d.meals||{}))L+=x.st==="plan"?2:x.st==="otro"?1:0;const sp=d.supps||{};if(supps().every(s=>sp[s.k]))L+=2;if(d.pasos)L+=3;if(d.peso)L+=2;if(d.revision)L+=5;let tr=false;for(const w of wlogsOn(date)){if(w.status==="hecho"){L+=10;tr=true}else if(w.status==="minimo"){L+=6;tr=true}}const e=d.erik||{};if(e.entreno)E+=10;if(e.comida)E+=5;if(e.pasos)E+=3;if(tr&&e.entreno)B=5;return {L,E,B}}
function allDates(){const s=new Set([...Object.keys(S.days),...Object.values(S.wlog).map(w=>w.date)]);return [...s].filter(Boolean).sort()}
function totals(from,to){let L=0,E=0,B=0;for(const d of allDates()){if(from&&d<from)continue;if(to&&d>to)continue;const p=points(d);L+=p.L;E+=p.E;B+=p.B}return {L,E,B,T:L+E+B}}
// Día cumplido: al menos 3 de las 4 comidas registradas y, si ese día tocaba entreno, entreno registrado (hecho o plan mínimo)
function dayDone(date){const d=S.days[date]||{};const meals=Object.values(d.meals||{}).filter(x=>x&&x.st).length;if(meals<3)return false;const tr=eventsOn(date).filter(e=>TRAIN.includes(e.type));if(tr.length&&!tr.some(e=>{const w=S.wlog[date+"_"+e.id];return w&&(w.status==="hecho"||w.status==="minimo")}))return false;return true}
function streak(){let n=0,d=TODAY;if(!dayDone(d))d=addD(d,-1);while(d>="2026-12-14"&&dayDone(d)){n++;d=addD(d,-1)}return n}
// Resumen para el entrenador (Claude): se copia o se comparte como texto
function coachSummary(days){const out=["RESUMEN PLAN LEIRE · "+days+" días hasta "+TODAY];for(let i=days-1;i>=0;i--){const date=addD(TODAY,-i);const d=S.days[date]||{},m=mealsFor(date),wl=wlogsOn(date);const lines=[];
 if(d.peso)lines.push("Peso: "+d.peso+" kg");
 const ml=[];for(const k of ["desayuno","comida","merienda","cena"]){const x=(d.meals||{})[k];if(!x||!x.st){ml.push(MEAL_NAMES[k]+": no registrada");continue}if(x.st==="plan")ml.push(MEAL_NAMES[k]+": plan ("+dish(m[k]).n+")");else ml.push(MEAL_NAMES[k]+": otra cosa ("+(x.items||[]).map(i=>i.n+" "+Math.round(+i.kcal||0)+" kcal").join(", ")+")")}lines.push(ml.join(" · "));
 if((d.extra||[]).length)lines.push("Extras: "+d.extra.map(i=>i.n+" "+Math.round(+i.kcal||0)+" kcal").join(", "));
 const e=eaten(date);lines.push("Total registrado: "+Math.round(e[0])+" kcal · P "+Math.round(e[1])+" · H "+Math.round(e[2])+" · G "+Math.round(e[3]));
 const sp=d.supps||{};lines.push("Suplementos: "+supps().filter(s=>sp[s.k]).length+"/"+supps().length+" · Pasos: "+(d.pasos?"sí":"no"));
 const evs=eventsOn(date).filter(x=>TRAIN.includes(x.type));for(const ev of evs){const w=S.wlog[date+"_"+ev.id];if(!w){lines.push("Entreno "+evTitle(ev)+": no registrado");continue}const ex=Object.entries(w.ex||{}).filter(([,v])=>v.kg!==undefined&&v.kg!==""||v.done).map(([k,v])=>exName(k)+(v.kg!==undefined&&v.kg!==""?" "+v.kg+"kg":"")+(v.done?"✓":""));lines.push("Entreno "+evTitle(ev)+": "+(w.status==="minimo"?"plan mínimo":"hecho")+(ex.length?" · "+ex.join(", "):"")+(w.note?" · Nota: "+w.note:""))}
 const er=d.erik||{};if(er.entreno||er.comida||er.pasos)lines.push("Erik: "+["entreno","comida","pasos"].filter(k=>er[k]).join(", "));
 out.push("\n"+date+(dayDone(date)?" ✅":"")+"\n"+lines.join("\n"))}
 out.push("\nRacha: "+streak()+" días");return out.join("\n")}
function exName(k){for(const s of Object.values(SESS))for(const [,l] of s.zones)for(const x of l)if(x[0]===k)return x[1];return k}
async function sendCoach(days){const t=coachSummary(days);try{if(navigator.share){await navigator.share({text:t});return}}catch(e){if(e&&e.name==="AbortError")return}try{await navigator.clipboard.writeText(t);toast("Copiado. Pégalo en el chat con Claude")}catch(e){openDlg(`<div class="row"><h2 class="sp" style="margin:0">Tu resumen</h2><button class="ghost" id="dclose">✕</button></div><p class="mut">Mantén pulsado, copia y pégalo en el chat.</p><textarea rows="14" readonly>${esc(t)}</textarea>`)}}

// ---------- escritura ----------
function saveDay(date,fn){const c=structuredClone(S.days[date]||{});fn(c);S.days[date]=c;render();put()}
function saveW(id,data){S.wlog[id]=data;render();put()}
function toast(t){const el=$("#toast");el.textContent=t;el.style.display="block";clearTimeout(toast.h);toast.h=setTimeout(()=>el.style.display="none",2200)}
const img=id=>id&&URLS[id]?`<img alt="" src="${URLS[id]}">`:"";
function phBox(key,label,cur){const id=cur||S.media[key];return `<div class="ph">${id&&URLS[id]?img(id):esc(label.slice(0,2).toUpperCase())}<label title="Añadir foto"><input type="file" accept="image/*" data-media="${esc(key)}"></label></div>`}

// ---------- vistas ----------
function itemRow(x,date){const d=S.days[date]||{};if(x.type==="supp"){const on=(d.supps||{})[x.s.k];return `<div class="it"><span class="t">${esc(x.t)}</span><div><span class="dot" style="background:${COL.supp}"></span>${esc(x.s.n)}${x.s.med?' <span class="tag" style="background:var(--supp)">medicamento</span>':""}</div><button class="chk ${on?"on":""}" data-supp="${esc(x.s.k)}" data-date="${date}" aria-label="Tomado">${on?"✓":""}</button></div>`}
 if(x.type==="food"){const st=((d.meals||{})[x.k]||{}).st;const t=dtot(x.id);const fi=(x.k==="cena"||x.k==="comida")&&(x.id.startsWith("fiesta"));return `<div class="it"><span class="t">${esc(x.t)}</span><div><span class="dot" style="background:${fi?COL.fiesta:COL.food}"></span><b>${MEAL_NAMES[x.k]}</b> · ${esc(dish(x.id).n)} <span class="mut">${Math.round(t[0])} kcal · ${Math.round(t[1])} g prot.</span></div><button class="chk ${st?"on":""}" data-meal="${x.k}" data-date="${date}" aria-label="Comido">${st==="otro"?"≈":st?"✓":""}</button></div>`}
 const e=x.e,w0=S.wlog[date+"_"+e.id],w=w0&&w0.status?w0:null,tr=TRAIN.includes(e.type);const dur=e.dur?` · ${e.dur} min`:"";return `<div class="it"><span class="t">${e.time==="00:00"?"Todo el día":esc(e.time)}</span><div><span class="dot" style="background:${COL[e.type]||COL.otro}"></span><b>${esc(evTitle(e))}</b><span class="mut">${dur}</span></div><button class="${tr?"chk "+(w?"on":""):"ghost"}" data-ev="${esc(e.id)}" aria-label="Abrir">${tr?(w?(w.status==="minimo"?"½":"✓"):"›"):"›"}</button></div>`}
function vHoy(){const date=TODAY<"2026-12-14"?"2026-12-14":TODAY;const pre=TODAY<"2026-12-14";const d=S.days[date]||{},p=points(date),m=mealsFor(date);const ex=allEvents().filter(e=>e.type==="examen"&&e.date>=TODAY).sort((a,b)=>a.date.localeCompare(b.date))[0];const days=ex?Math.round((pd(ex.date)-pd(TODAY))/864e5):null;
 return `${installHint()}${pre?`<div class="card"><h3>El plan empieza mañana, lunes 14</h3><p class="mut">Esto es lo que te toca mañana. Hoy: prepara la mochila, pésate mañana en ayunas y hazte las fotos del día 1.</p></div>`:""}
 <h2>${pre?"Mañana":"Hoy"}, ${esc(fmtL(date))}</h2>${m.fiesta?`<div class="card"><span class="tag" style="background:var(--acc);color:#231a16">Día de fiesta</span> ${esc(m.fiesta)}: come ligero antes, un plato y sin repetir, y mañana vuelta al plan.</div>`:""}${m.viaje?`<div class="card"><span class="tag" style="background:var(--trip)">Viaje</span> ${esc(m.viaje)}: 12.000 pasos y una comida libre al día.</div>`:""}
 <div class="card">${agenda(date).map(x=>itemRow(x,date)).join("")}</div>
 <div class="card"><h3>Registro rápido</h3>
 <div class="it"><span class="t">Pasos</span><div>${PASOS(date)} pasos</div><button class="chk ${d.pasos?"on":""}" data-flag="pasos" data-date="${date}" aria-label="Pasos hechos">${d.pasos?"✓":""}</button></div>
 <div class="it"><span class="t">Peso</span><div><input type="number" step="0.1" inputmode="decimal" placeholder="kg en ayunas" value="${esc(d.peso||"")}" data-peso="${date}"></div><span class="mut">kg</span></div>
 <div class="it"><span class="t">Erik</span><div class="row">${["entreno","comida","pasos"].map(k=>`<button class="${(d.erik||{})[k]?"ok":"ghost"}" data-erik="${k}" data-date="${date}">${{entreno:"Entrenó",comida:"Comió bien",pasos:"Pasos"}[k]}</button>`).join("")}</div><span></span></div></div>
 <div class="pts"><div><span class="mut">Tus puntos hoy</span><div class="big">${p.L}</div></div><div><span class="mut">Erik hoy</span><div class="big">${p.E}</div></div><div><span class="mut">Racha</span><div class="big">${streak()}</div><span class="mut">días</span></div></div>
 ${ex?`<div class="card"><b>${days===0?"Hoy":"Faltan "+days+" días"}</b>: ${esc(ex.title)} (${esc(fmtS(ex.date))}, ${esc(ex.time)}). Entrenar te ayuda a rendir más al estudiar.</div>`:""}`}
function installHint(){const standalone=navigator.standalone||matchMedia("(display-mode: standalone)").matches;if(standalone||localStorage.getItem("planLeire.hideHint"))return "";return `<div class="warn"><b>Instálala en tu iPhone:</b> en Safari toca Compartir (el cuadrado con la flecha) y después «Añadir a pantalla de inicio». Así se abre a pantalla completa y funciona sin internet. <button class="ghost" data-hidehint="1" style="margin-top:6px">Entendido</button></div>`}
function PASOS(d){return d<="2026-12-18"?"9.000":d>="2026-12-27"&&d<="2026-12-30"?"12.000":d>="2027-01-11"&&d<="2027-01-17"?"8.000-10.000":d>="2027-01-18"?"12.000":"10.000"}
function vCal(){const y=calM.getFullYear(),mo=calM.getMonth();const first=new Date(y,mo,1);let st=(first.getDay()+6)%7;const cells=[];const start=new Date(y,mo,1-st);for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);cells.push(d)}const evs=allEvents();
 const dots=date=>{const t=new Set(evs.filter(e=>e.date===date).map(e=>TRAIN.includes(e.type)?"gym":e.type));const m=mealsFor(date);if(m.fiesta)t.add("fiesta");if(m.viaje)t.add("viaje");return [...t].slice(0,4).map(k=>`<i style="background:${COL[k]||COL.otro}"></i>`).join("")};
 return `<h2 class="row"><button class="ghost" id="cprev" aria-label="Mes anterior">‹</button><span class="sp" style="text-align:center;text-transform:capitalize">${calM.toLocaleDateString("es-ES",{month:"long",year:"numeric"})}</span><button class="ghost" id="cnext" aria-label="Mes siguiente">›</button></h2>
 <div class="cal">${["L","M","X","J","V","S","D"].map(h=>`<span class="h">${h}</span>`).join("")}${cells.map(d=>{const s=ymd(d);return `<button data-day="${s}" class="${d.getMonth()!==mo?"out ":""}${s===TODAY?"today ":""}${s===selDay?"sel":""}">${d.getDate()}<span class="dots">${dots(s)}</span></button>`}).join("")}</div>
 <p class="mut row"><span><span style="background:var(--gym);display:inline-block;width:8px;height:8px;border-radius:50%"></span> Entreno</span><span><span style="background:var(--exam);display:inline-block;width:8px;height:8px;border-radius:50%"></span> Examen</span><span><span style="background:var(--acc);display:inline-block;width:8px;height:8px;border-radius:50%"></span> Fiesta</span><span><span style="background:var(--trip);display:inline-block;width:8px;height:8px;border-radius:50%"></span> Viaje</span></p>
 <h2>${esc(fmtL(selDay))}</h2><div class="card">${agenda(selDay).map(x=>itemRow(x,selDay)).join("")}</div>
 <details class="card"><summary>+ Añadir evento</summary><form id="addev" class="grid2"><input name="title" placeholder="Qué" required style="grid-column:1/-1"><input name="date" type="date" value="${selDay}" required><input name="time" type="time" value="10:00" required><input name="dur" type="number" min="0" value="60" aria-label="Duración en minutos"><select name="type"><option value="otro">Personal</option><option value="examen">Examen</option><option value="uni">Clase</option><option value="paseo">Actividad</option><option value="viaje">Viaje</option></select><button class="pri" style="grid-column:1/-1">Añadir</button></form></details>`}
function mealCard(date,k,id){const d=S.days[date]||{},x=(d.meals||{})[k]||{},ds=dish(id),t=dtot(id);const pid=x.photo||S.media["dish-"+id];return `<div class="card"><div class="row"><div class="ph">${pid&&URLS[pid]?img(pid):esc(MEAL_NAMES[k].slice(0,1))}<label title="Foto de lo que has comido"><input type="file" accept="image/*" data-mealphoto="${k}" data-date="${date}"></label></div><div class="sp"><span class="mut">${MEAL_NAMES[k]} · ${esc(mealTime(date,k))}</span><h3>${esc(ds.n)}</h3><span class="mut">${Math.round(t[0])} kcal · P ${r1(t[1])} g · H ${r1(t[2])} g · G ${r1(t[3])} g</span></div></div>
 <details><summary>Ingredientes, valores y receta</summary><div class="scroll"><table><tr><th>Ingrediente</th><th>Cant.</th><th class="n">kcal</th><th class="n">P</th><th class="n">H</th><th class="n">G</th></tr>${(ds.ing||[]).map(i=>`<tr><td>${esc(i[0])}</td><td>${esc(i[1])}</td><td class="n">${Math.round(i[2])}</td><td class="n">${r1(i[3])}</td><td class="n">${r1(i[4])}</td><td class="n">${r1(i[5])}</td></tr>`).join("")}<tr><th>Total</th><th></th><th class="n">${Math.round(t[0])}</th><th class="n">${r1(t[1])}</th><th class="n">${r1(t[2])}</th><th class="n">${r1(t[3])}</th></tr></table></div><p>${esc(ds.rec||"")}</p></details>
 <div class="row"><button class="${x.st==="plan"?"ok":"ghost"}" data-meal="${k}" data-date="${date}" data-set="plan">✓ Comido</button><button class="${x.st==="otro"?"ok":"ghost"}" data-other="${k}" data-date="${date}">Otra cosa</button>${x.st?`<button class="ghost" data-meal="${k}" data-date="${date}" data-set="">Deshacer</button>`:""}</div>
 ${x.st==="otro"?`<p class="mut">Has comido: ${(x.items||[]).map(i=>esc(i.n)+" ("+Math.round(+i.kcal||0)+" kcal)").join(", ")||"—"}</p>`:""}</div>`}
function bars(a,tg){const L=[["kcal","kcal",0],["Proteína","p",1],["Hidratos","c",2],["Grasa","f",3]];return `<div class="macros">${L.map(([n,k,i])=>`<div><span class="mut">${n}</span><b>${Math.round(a[i])}</b><span class="mut">/ ${tg[k]}${k==="kcal"?"":" g"}</span><div class="bar"><i style="width:${Math.min(100,a[i]/tg[k]*100)}%;background:${a[i]>tg[k]*1.08?"var(--acc)":"var(--br)"}"></i></div></div>`).join("")}</div>`}
function vFood(){const date=foodDay,m=mealsFor(date),d=S.days[date]||{},a=eaten(date),pl=planned(date),tg=target();
 return `<h2 class="row"><button class="ghost" id="fprev" aria-label="Día anterior">‹</button><span class="sp" style="text-align:center">${esc(fmtL(date))}</span><button class="ghost" id="fnext" aria-label="Día siguiente">›</button></h2>
 ${m.fiesta?`<div class="card"><span class="tag" style="background:var(--acc);color:#231a16">Fiesta</span> ${esc(m.fiesta)}</div>`:""}
 <div class="card"><h3>Lo que llevas hoy</h3>${bars(a,tg)}<p class="mut">El menú del día suma ${Math.round(pl[0])} kcal y ${Math.round(pl[1])} g de proteína. Valores aproximados.</p></div>
 ${["desayuno","comida","merienda","cena"].map(k=>mealCard(date,k,m[k])).join("")}
 <div class="card"><h3>Extras del día</h3>${(d.extra||[]).map((i,n)=>`<div class="it"><span class="t">${Math.round(+i.kcal||0)}</span><div>${esc(i.n)} <span class="mut">P ${r1(+i.p||0)} · H ${r1(+i.c||0)} · G ${r1(+i.f||0)}</span></div><button class="ghost" data-delx="${n}" data-date="${date}" aria-label="Quitar">×</button></div>`).join("")||'<p class="mut">Nada fuera del plan. ¡Bien!</p>'}<button class="ghost" data-addx="${date}">+ Añadir algo que he comido</button></div>
 <div class="card"><h3>Suplementos y medicación</h3>${supps().map(s=>itemRow({t:s.t,type:"supp",s},date)).join("")}<details><summary>Cambiar nombres y horas</summary>${supps().map(s=>`<div class="it" style="grid-template-columns:minmax(0,1fr) 110px"><input value="${esc(s.n)}" data-suppname="${esc(s.k)}" aria-label="Nombre"><input type="time" value="${esc(s.t)}" data-supptime="${esc(s.k)}"></div>`).join("")}</details><p class="mut">Sigue siempre las indicaciones de tu médica para la medicación. Los nombres y horas que cambies aquí se guardan solo en tu móvil.</p></div>
 <h2>Plan semanal</h2><div class="card scroll"><table><tr><th>Día</th><th>Comida</th><th>Merienda</th><th>Cena</th><th class="n">kcal</th></tr>${[1,2,3,4,5,6,0].map(i=>{const w=WEEK[i];const t=["desayuno",w.comida,w.merienda,w.cena].map(dtot).reduce((a,b)=>a.map((v,j)=>v+b[j]));return `<tr><td>${["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"][i]}</td><td>${esc(dish(w.comida).n)}</td><td>${esc(dish(w.merienda).n)}</td><td>${esc(dish(w.cena).n)}</td><td class="n">${Math.round(t[0])}</td></tr>`}).join("")}</table><p class="mut">Desayuno todos los días: ${esc(dish("desayuno").n)}. Los días de fiesta y el viaje a Francia cambian el menú; lo ves en cada día.</p></div>`}
function sessEvents(){return allEvents().filter(e=>TRAIN.includes(e.type)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))}
function vTrain(){const ev=sessEvents();const isDone=e=>{const w=S.wlog[e.date+"_"+e.id];return !!(w&&w.status)};const next=ev.find(e=>e.date>=TODAY&&!isDone(e));let wk="",html="";for(const e of ev){const mon=addD(e.date,-((pd(e.date).getDay()+6)%7));if(mon!==wk){html+=`${wk?"</div>":""}<h3 style="margin-top:18px">Semana del ${esc(fmtS(mon))}</h3><div class="card">`;wk=mon}const w0=S.wlog[e.date+"_"+e.id],w=w0&&w0.status?w0:null;html+=`<div class="it"><span class="t">${esc(fmtS(e.date).split(",")[0])} ${pd(e.date).getDate()}</span><div><b>${esc(evTitle(e))}</b><br><span class="mut">${e.time==="00:00"?"":esc(e.time)} ${w?(w.status==="minimo"?"· Plan mínimo hecho":"· Hecho ✓"):""}</span></div><button class="chk ${w?"on":""}" data-ev="${esc(e.id)}" aria-label="Abrir">${w?(w.status==="minimo"?"½":"✓"):"›"}</button></div>`}
 const done=ev.filter(isDone).length;
 return `${next?`<div class="card"><span class="mut">Siguiente entreno · ${esc(fmtL(next.date))} ${esc(next.time)}</span><h3>${esc(evTitle(next))}</h3><div class="row" style="margin-top:8px"><button class="pri" data-ev="${esc(next.id)}">Empezar</button></div></div>`:""}
 <div class="card"><b>${done}</b> de ${ev.length} sesiones registradas.<div class="bar" style="margin-top:6px"><i style="width:${ev.length?done/ev.length*100:0}%"></i></div></div>${html}</div>`}
function vReto(){const t=totals(),mon=addD(TODAY,-((pd(TODAY).getDay()+6)%7)),w=totals(mon,addD(mon,6));const rw=S.cfg.rewards||REWARDS;const nx=rw.find(r=>t.T<r[0]);const pv=[...rw].reverse().find(r=>t.T>=r[0]);const weights=Object.entries(S.days).filter(([,d])=>d.peso).map(([k,d])=>[k,+d.peso]).sort();
 return `<div class="row" style="margin:22px 0 10px"><h2 class="sp" style="margin:0">Reto Leire + Erik</h2><span class="fire" aria-label="Racha de días cumplidos">🔥 ${streak()}</span></div>
 <div class="card"><h3>Tu entrenador</h3><p class="mut">Manda a Claude un resumen de tus comidas, entrenos y kilos para que lo analice. Se comparte como texto: elige Claude o cópialo y pégalo en el chat.</p><div class="row"><button class="pri" data-coach="7">Enviar última semana</button><button class="ghost" data-coach="1">Solo hoy</button></div></div>
 ${syncCard()}<div class="pts"><div><span class="mut">Leire</span><div class="big">${t.L}</div></div><div><span class="mut">Erik</span><div class="big">${t.E}</div></div><div><span class="mut">Juntos</span><div class="big">${t.T}</div><span class="mut">+${t.B} bonus</span></div></div>
 <div class="card"><h3>${nx?"Próxima recompensa: "+esc(nx[1]):"¡Todas las recompensas conseguidas!"}</h3>${nx?`<div class="bar" style="margin:8px 0"><i style="width:${Math.min(100,(t.T-(pv?pv[0]:0))/(nx[0]-(pv?pv[0]:0))*100)}%"></i></div><span class="mut">${t.T} de ${nx[0]} puntos</span>`:""}
 ${rw.map(r=>`<div class="it"><span class="t">${r[0]}</span><div>${esc(r[1])}</div><span>${t.T>=r[0]?"🏆":""}</span></div>`).join("")}</div>
 <div class="card"><h3>Esta semana</h3><p>Leire <b>${w.L}</b> · Erik <b>${w.E}</b>. ${w.L===w.E?"Empate.":(w.L>w.E?"Leire":"Erik")+" elige el plan del sábado."}</p><p class="mut">Racha: ${streak()} días cumplidos seguidos. Un día cuenta si registras al menos 3 de las 4 comidas y, si ese día toca entreno, lo marcas como hecho o plan mínimo.</p></div>
 <details class="card"><summary>Cómo se ganan los puntos</summary><table><tr><td>Entreno hecho</td><td class="n">10</td></tr><tr><td>Plan mínimo</td><td class="n">6</td></tr><tr><td>Cada comida según el plan (otra cosa: 1)</td><td class="n">2</td></tr><tr><td>Todos los suplementos y medicación</td><td class="n">2</td></tr><tr><td>Pasos del día</td><td class="n">3</td></tr><tr><td>Pesarte</td><td class="n">2</td></tr><tr><td>Revisión semanal</td><td class="n">5</td></tr><tr><td>Erik: entreno / comer bien / pasos</td><td class="n">10 / 5 / 3</td></tr><tr><td>Bonus: los dos entrenáis el mismo día</td><td class="n">5</td></tr></table><p class="mut">Lo de Erik lo marcas tú desde Hoy. Él no ve la app.</p></details>
 <div class="card"><h3>Revisión semanal</h3><p class="mut">Domingo: cuántos días habéis cumplido, qué os hizo fallar y qué cambiáis.</p><button class="${(S.days[TODAY]||{}).revision?"ok":"ghost"}" data-flag="revision" data-date="${TODAY}">${(S.days[TODAY]||{}).revision?"✓ Revisión hecha":"Marcar revisión hecha hoy"}</button></div>
 <h2>Tu peso</h2><div class="card">${weights.length>1?`<svg class="chart" id="wchart" role="img" aria-label="Evolución del peso"></svg>`:""}${weights.length?`<table>${weights.slice().reverse().map(([k,v])=>`<tr><td>${esc(fmtS(k))}</td><td class="n">${esc(v)} kg</td></tr>`).join("")}</table>`:'<p class="mut">Apunta el peso del lunes en Hoy y aquí verás la evolución.</p>'}<p class="mut">Meta: 58-60 kg. Hito de finales de enero: 61-62 kg.</p></div>
 <h2>Tus datos</h2><div class="card"><p class="mut">Todo lo que registras se guarda solo en este móvil. Haz una copia de vez en cuando (por ejemplo cada domingo) y guárdala en Archivos o en iCloud: si borras la app o los datos de Safari, con la copia lo recuperas. Las fotos no van en la copia.</p><div class="row"><button class="pri" data-export="1">Guardar copia</button><label class="ghost" style="display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;font-weight:400;cursor:pointer">Restaurar copia<input type="file" accept="application/json,.json" data-import="1" style="display:none"></label></div></div>`}
function drawChart(){const svg=$("#wchart");if(!svg)return;const pts=Object.entries(S.days).filter(([,d])=>d.peso).map(([k,d])=>[pd(k).getTime(),+d.peso]).sort((a,b)=>a[0]-b[0]);const W=svg.clientWidth||300,H=160,p=28;const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys,58)-0.5,y1=Math.max(...ys)+0.5;const X=v=>p+(v-x0)/((x1-x0)||1)*(W-p-10),Y=v=>10+(y1-v)/(y1-y0)*(H-30);svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.innerHTML=`<line x1="${p}" x2="${W-10}" y1="${Y(60)}" y2="${Y(60)}" stroke="var(--ok)" stroke-dasharray="4 4"/><text x="${p}" y="${Y(60)-4}" font-size="11" fill="var(--ok)">60 kg</text><polyline fill="none" stroke="var(--br)" stroke-width="3" points="${pts.map(q=>X(q[0])+","+Y(q[1])).join(" ")}"/>${pts.map(q=>`<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="4" fill="var(--br)"/>`).join("")}<text x="${W-10}" y="${H-4}" font-size="12" text-anchor="end" fill="var(--mut)">${esc(ys[ys.length-1])} kg</text>`}

// ---------- diálogos ----------
function openDlg(h){$("#dlgbox").innerHTML=h;$("#dlg").style.display="flex";document.body.style.overflow="hidden"}
function closeDlg(){$("#dlg").style.display="none";$("#dlgbox").innerHTML="";$("#dlgbox").dataset.ev="";document.body.style.overflow=""}
function openEv(id){const e=allEvents().find(x=>x.id===id);if(!e)return;const wid=e.date+"_"+e.id,w=S.wlog[wid]||{};const tr=TRAIN.includes(e.type);let body="";
 if(e.type==="gym"||e.type==="casa"){const s=SESS[e.sess]||{zones:[]};const full=["pierna","torsoA","gluteo","torsoB"].includes(e.sess);body+=`<div class="card"><b>Hoy:</b> ${esc(e.type==="gym"&&!s.simple?fzNote(e.date):"")} ${esc(s.extra||"")}${e.type==="gym"&&!s.simple?"<br>Calentamiento: 5 min de cinta (5 %, 4,5 km/h) + rotaciones de cadera, zancada con giro y cat-camel.":""}${s.cinta?`<br><b>Al final:</b> ${cintaMin(e.date)} min de cinta inclinada. ${esc(CINTA_PROT)}`:""}${s.simple?"":`<br><span class="mut">Plan mínimo: calentamiento + 2 primeros ejercicios + 10 min de cinta.</span>`}</div>`;let n=0;
  for(const [z,list] of s.zones){body+=`<h3 style="margin-top:14px">${esc(z)}</h3>`;for(const [k,name,sets,reps,rest,kg,tip] of list){n++;const lx=(w.ex||{})[k]||{};const sets2=full&&e.date>="2027-01-25"&&n<=2?4:sets;const pre=lx.kg??lastKg(k,e.date)??(kg||"");body+=`<div class="ex">${phBox("ex-"+k,name)}<div><b>${esc(name)}</b><br><span class="mut">${sets2} × ${esc(reps)} · descanso ${esc(rest)}</span>${tip?`<br><span class="mut">${esc(tip)}</span>`:""} · <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(name+" técnica gimnasio")}" target="_blank" rel="noopener">ver vídeo</a><div class="kg"><input type="number" step="0.5" inputmode="decimal" data-kg="${esc(k)}" value="${esc(pre)}" aria-label="Kilos"><span class="mut">kg</span><button class="chk ${lx.done?"on":""}" data-exdone="${esc(k)}" aria-label="Hecho">${lx.done?"✓":""}</button></div></div></div>`}}const cmin=s.cinta?cintaMin(e.date)+" min de cinta inclinada":/cinta/i.test(s.extra||"")?"5-10 min de cinta suave":"";if(cmin){const lx=(w.ex||{}).cardio||{};body+=`<h3 style="margin-top:14px">Cardio</h3><div class="ex"><div class="ph">🏃‍♀️</div><div><b>${esc(cmin)}</b><br><span class="mut">${s.cinta?esc(CINTA_PROT):"Ritmo suave para terminar."}</span><div class="kg"><span class="mut sp">Hecho</span><button class="chk ${lx.done?"on":""}" data-exdone="cardio" aria-label="Cardio hecho">${lx.done?"✓":""}</button></div></div></div>`}}
 else if(e.type==="cardio"){body+=`<div class="card"><ol><li>5 min caminando en cinta (3 %, 5 km/h).</li><li>${esc(LEVELS[e.level]||"")}, con la cinta en llano o al 1 %.</li><li>10 min de cinta inclinada (8 %, 4,5-5 km/h).</li><li>Core, 3 vueltas: dead bug 10 por lado, plancha 30-40 s, bird dog 10 por lado.</li></ol><p class="mut">${esc(ASMA)}</p></div>`}
 else if(e.type==="run"){body+=`<div class="card"><p>5 min caminando rápido, luego <b>${esc(LEVELS[e.level]||"")}</b>, y 5 min caminando.</p><p class="mut">${esc(ASMA)} Si hace mucho frío, viento o lluvia: haz Casa B.</p><p class="mut">Plan mínimo: 20 min de paseo rápido.</p></div>`}
 else if(tr){body+=`<div class="card">${esc(e.detail||"Muévete y suma pasos.")}</div>`}
 if(e.type==="examen")body+=`<div class="card">Duración aproximada: ${e.dur||90} min. Desayuna como siempre, y si quieres, tu merienda a media mañana.</div>`;
 openDlg(`<div class="row"><div class="sp"><span class="mut">${esc(fmtL(e.date))}${e.time&&e.time!=="00:00"?" · "+esc(e.time):""}</span><h2 style="margin:4px 0">${esc(evTitle(e))}</h2></div><button class="ghost" id="dclose" aria-label="Cerrar">✕</button></div>${body}
 ${tr?`<div class="card"><h3>Registro</h3><div class="row" style="margin:8px 0"><button class="ok" data-wstatus="hecho">✓ Hecho</button><button class="ghost" data-wstatus="minimo">Plan mínimo</button>${w.status?`<button class="ghost" data-wstatus="">Borrar registro</button>`:""}</div>${w.photo&&URLS[w.photo]?`<img alt="Foto del entreno" src="${URLS[w.photo]}" style="width:100%;max-height:340px;object-fit:cover;border-radius:12px;margin:4px 0 10px">`:""}<div class="row"><div class="ph" style="font-size:14px;text-align:center;line-height:1.1">${w.photo&&URLS[w.photo]?"Cambiar<br>foto":"📷<br>Foto"}<label title="Añadir foto del entreno"><input type="file" accept="image/*" data-wphoto="1"></label></div><textarea id="wnote" rows="2" placeholder="Nota (cómo te has sentido, cambios…)" class="sp">${esc(w.note||"")}</textarea></div><p class="mut">${w.status?"Registrado: "+(w.status==="minimo"?"plan mínimo":"hecho"):"Toca «Hecho» al terminar; los kilos que cambies se guardan solos."}</p></div>`:""}
 <details class="card"><summary>Cambiar fecha u hora</summary><form id="edev" class="grid2"><input name="date" type="date" value="${esc(e.date)}"><input name="time" type="time" value="${esc(e.time)}"><button class="pri">Guardar</button><button type="button" class="ghost" id="delev">Eliminar evento</button></form></details>`);
 $("#dlgbox").dataset.ev=id}
function wSave(id,patch){const e=allEvents().find(x=>x.id===id);const wid=e.date+"_"+e.id;const w=structuredClone(S.wlog[wid]||{date:e.date,ev:e.id,sess:e.sess||e.type});Object.assign(w,patch);saveW(wid,w)}
function exPatch(id,k,f){const e=allEvents().find(x=>x.id===id);const wid=e.date+"_"+e.id;const w=structuredClone(S.wlog[wid]||{date:e.date,ev:e.id,sess:e.sess||e.type});w.ex=w.ex||{};w.ex[k]=Object.assign({},w.ex[k]||{},f);S.wlog[wid]=w;put()}
function otherDlg(date,k){openDlg(`<div class="row"><h2 class="sp" style="margin:0">${k?"¿Qué has comido en "+MEAL_NAMES[k].toLowerCase()+"?":"Añadir algo que he comido"}</h2><button class="ghost" id="dclose" aria-label="Cerrar">✕</button></div>
 <p class="mut">Elige uno rápido o escribe tus valores (mira la etiqueta).</p><div class="seg">${PRESETS.map((p,i)=>`<button type="button" data-pre="${i}">${esc(p[0])}</button>`).join("")}</div>
 <form id="oform" class="grid2" data-date="${date}" data-k="${k||""}"><input name="n" placeholder="Qué" required style="grid-column:1/-1"><input name="kcal" type="number" inputmode="decimal" placeholder="kcal" required><input name="p" type="number" step="0.1" inputmode="decimal" placeholder="Proteína g"><input name="c" type="number" step="0.1" inputmode="decimal" placeholder="Hidratos g"><input name="f" type="number" step="0.1" inputmode="decimal" placeholder="Grasa g"><button class="pri" style="grid-column:1/-1">Guardar</button></form>`)}

// ---------- render ----------
function render(){if(!EV)return;const f=document.activeElement;if(f&&f.matches&&f.matches("#view input,#view textarea"))return;$("#view").innerHTML=view==="hoy"?vHoy():view==="calendario"?vCal():view==="comidas"?vFood():view==="entrenos"?vTrain():vReto();for(const b of document.querySelectorAll("nav button")){if(b.dataset.v===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}drawChart();const oe=$("#dlgbox").dataset.ev;if(oe&&$("#dlg").style.display==="flex"){const sc=$("#dlgbox").scrollTop;const ae=document.activeElement;if(!(ae&&$("#dlgbox").contains(ae)&&ae.matches("input,textarea"))){openEv(oe);$("#dlgbox").scrollTop=sc}}}

// ---------- eventos ----------
document.addEventListener("click",async ev=>{const b=ev.target.closest("button,[data-day]");if(!b)return;const ds=b.dataset;
 if(ds.v){view=ds.v;history.replaceState(null,"","#"+view);scrollTo(0,0);render();return}
 if(b.id==="dclose"){closeDlg();return}
 if(ds.hidehint){localStorage.setItem("planLeire.hideHint","1");render();return}
 if(ds.day){selDay=ds.day;render();return}
 if(b.id==="cprev"||b.id==="cnext"){calM.setMonth(calM.getMonth()+(b.id==="cprev"?-1:1));render();return}
 if(b.id==="fprev"||b.id==="fnext"){foodDay=addD(foodDay,b.id==="fprev"?-1:1);render();return}
 if(ds.supp){saveDay(ds.date,c=>{c.supps=c.supps||{};c.supps[ds.supp]=!c.supps[ds.supp]});return}
 if(ds.meal!==undefined&&ds.meal){const v=ds.set!==undefined?ds.set:(((S.days[ds.date]||{}).meals||{})[ds.meal]||{}).st?"":"plan";saveDay(ds.date,c=>{c.meals=c.meals||{};c.meals[ds.meal]=Object.assign({},c.meals[ds.meal]||{},{st:v});if(v!=="otro")delete c.meals[ds.meal].items});return}
 if(ds.other){otherDlg(ds.date,ds.other);return}
 if(ds.addx){otherDlg(ds.addx,"");return}
 if(ds.delx!==undefined){saveDay(ds.date,c=>{c.extra=(c.extra||[]).filter((_,i)=>i!=ds.delx)});return}
 if(ds.flag){saveDay(ds.date,c=>{c[ds.flag]=!c[ds.flag]});return}
 if(ds.erik){saveDay(ds.date,c=>{c.erik=c.erik||{};c.erik[ds.erik]=!c.erik[ds.erik]});return}
 if(ds.ev){openEv(ds.ev);return}
 if(ds.export){exportData();return}
 if(ds.coach){sendCoach(+ds.coach);return}
 if(ds.sync==="now"){syncSha=null;await syncNow();toast(localStorage.getItem(SYNC_LAST)?"Sincronizado":"No se ha podido sincronizar");return}
 if(ds.sync==="restore"){syncRestore();return}
 if(ds.sync==="off"){if(confirm("¿Desactivar la conexión? Se borra la clave de este móvil.")){localStorage.removeItem(SYNC_TOK_KEY);render()}return}
 if(ds.pre!==undefined){const p=PRESETS[ds.pre],f=$("#oform");f.n.value=p[0];f.kcal.value=p[1];f.p.value=p[2];f.c.value=p[3];f.f.value=p[4];return}
 const id=$("#dlgbox").dataset.ev;
 if(ds.wstatus!==undefined&&id){const kg={};for(const i of document.querySelectorAll("[data-kg]"))if(i.value!=="")kg[i.dataset.kg]=+i.value;const e=allEvents().find(x=>x.id===id);const wid=e.date+"_"+e.id;const w=structuredClone(S.wlog[wid]||{date:e.date,ev:e.id,sess:e.sess||e.type});w.ex=w.ex||{};for(const [k,v] of Object.entries(kg))w.ex[k]=Object.assign({},w.ex[k]||{},{kg:v});w.status=ds.wstatus;w.note=($("#wnote")||{}).value||"";w.ts=Date.now();if(!ds.wstatus){delete S.wlog[wid];put();render();return}saveW(wid,w);toast(ds.wstatus==="hecho"?"¡Entreno registrado! +10":"Plan mínimo registrado. +6");return}
 if(ds.exdone&&id){const e=allEvents().find(x=>x.id===id);const cur=(((S.wlog[e.date+"_"+e.id]||{}).ex||{})[ds.exdone]||{}).done;exPatch(id,ds.exdone,{done:!cur});b.classList.toggle("on",!cur);b.textContent=!cur?"✓":"";return}
 if(b.id==="delev"&&id){const e=allEvents().find(x=>x.id===id);S.events[id]=Object.assign({},S.events[id]||{},{deleted:true,date:e.date});put();closeDlg();render();toast("Evento eliminado");return}
});
document.addEventListener("submit",ev=>{ev.preventDefault();const f=ev.target;
 if(f.id==="syncform"){localStorage.setItem(SYNC_REPO_KEY,f.repo.value.trim());localStorage.setItem(SYNC_TOK_KEY,f.tok.value.trim());syncSha=null;document.activeElement?.blur();(async()=>{const g=await fetch("https://api.github.com/repos/"+syncRepo(),{headers:{Authorization:"Bearer "+syncTok(),Accept:"application/vnd.github+json"},cache:"no-store"});if(g.ok){toast("¡Conectado!");await syncNow()}else{localStorage.removeItem(SYNC_TOK_KEY);toast(g.status===404?"No encuentro ese repositorio":"La clave no funciona")}render()})();return}
 if(f.id==="addev"){const id="u"+Date.now().toString(36);const o={date:f.date.value,time:f.time.value,dur:+f.dur.value||0,type:f.type.value,title:f.title.value.trim()};S.events[id]=o;put();selDay=o.date;f.querySelector("button")?.blur();toast("Evento añadido");render();return}
 if(f.id==="edev"){const id=$("#dlgbox").dataset.ev;S.events[id]=Object.assign({},S.events[id]||{},{date:f.date.value,time:f.time.value});put();closeDlg();render();toast("Cambiado");return}
 if(f.id==="oform"){const it={n:f.n.value.trim(),kcal:+f.kcal.value||0,p:+f.p.value||0,c:+f.c.value||0,f:+f.f.value||0};const date=f.dataset.date,k=f.dataset.k;document.activeElement?.blur();closeDlg();saveDay(date,c=>{if(k){c.meals=c.meals||{};const m=c.meals[k]&&c.meals[k].st==="otro"?c.meals[k]:{st:"otro",items:[]};m.items=(m.items||[]).concat(it);c.meals[k]=m}else c.extra=(c.extra||[]).concat(it)});toast("Guardado");return}
});
document.addEventListener("change",async ev=>{const t=ev.target,ds=t.dataset;
 if(ds.peso!==undefined){const v=t.value?+t.value:null;t.blur();saveDay(ds.peso,c=>{if(v)c.peso=v;else delete c.peso});toast("Peso guardado");return}
 if(ds.suppname){S.cfg.suppNames=Object.assign({},S.cfg.suppNames||{},{[ds.suppname]:t.value.trim()});put();t.blur();render();toast("Nombre cambiado");return}
 if(ds.supptime){S.cfg.suppTimes=Object.assign({},S.cfg.suppTimes||{},{[ds.supptime]:t.value});put();toast("Hora cambiada");return}
 if(ds.kg){const id=$("#dlgbox").dataset.ev;if(id)exPatch(id,ds.kg,{kg:t.value===""?"":+t.value});return}
 if(ds.import&&t.files[0]){importData(t.files[0]);t.value="";return}
 if(t.type==="file"&&t.files[0]){const aid=await upload(t.files[0]);t.value="";t.blur();if(!aid)return;const refresh=()=>{const oe=$("#dlgbox").dataset.ev;if(oe&&$("#dlg").style.display==="flex"){const sc=$("#dlgbox").scrollTop;openEv(oe);$("#dlgbox").scrollTop=sc}};setTimeout(refresh,0);
  if(ds.media){S.media[ds.media]=aid;put();render();toast("Foto guardada");return}
  if(ds.mealphoto){saveDay(ds.date,c=>{c.meals=c.meals||{};c.meals[ds.mealphoto]=Object.assign({},c.meals[ds.mealphoto]||{},{photo:aid})});toast("Foto guardada");return}
  if(ds.wphoto){const id=$("#dlgbox").dataset.ev;wSave(id,{photo:aid});toast("Foto guardada")}}
});
document.addEventListener("input",ev=>{if(ev.target.id==="wnote"){clearTimeout(ev.target._t);ev.target._t=setTimeout(()=>{const id=$("#dlgbox").dataset.ev;const e=allEvents().find(x=>x.id===id);if(e&&S.wlog[e.date+"_"+id])wSave(id,{note:ev.target.value})},900)}});
$("#dlg").addEventListener("click",e=>{if(e.target.id==="dlg")closeDlg()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDlg()});
addEventListener("hashchange",()=>{const v=location.hash.slice(1);if(["hoy","calendario","comidas","entrenos","reto"].includes(v)&&v!==view){view=v;render()}});

// ---------- copia de seguridad ----------
async function exportData(){saveNow();const blob=new Blob([JSON.stringify({app:"plan-leire",exportado:new Date().toISOString(),datos:S},null,1)],{type:"application/json"});const name="plan-leire-copia-"+TODAY+".json";const file=new File([blob],name,{type:"application/json"});
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:"Copia Plan Leire"});return}}catch(e){if(e&&e.name==="AbortError")return}
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove()}
async function importData(file){try{const j=JSON.parse(await file.text());const d=j.datos||j;if(!d||typeof d!=="object"||!("days" in d))throw 0;if(!confirm("¿Sustituir los datos de este móvil por los de la copia?"))return;for(const k of Object.keys(S))S[k]=d[k]&&typeof d[k]==="object"?d[k]:{};saveNow();render();toast("Copia restaurada")}catch(e){toast("Ese archivo no es una copia válida")}}

// ---------- sincronización privada con GitHub (token solo en este móvil) ----------
const SYNC_REPO_KEY="planLeire.syncRepo",SYNC_TOK_KEY="planLeire.syncToken",SYNC_LAST="planLeire.syncLast";
let syncT=null,syncSha=null,syncBusy=false;
const syncRepo=()=>localStorage.getItem(SYNC_REPO_KEY)||"preireyperikbodos2304/plan-nutri-datos";
const syncTok=()=>localStorage.getItem(SYNC_TOK_KEY)||"";
const b64=s=>btoa(unescape(encodeURIComponent(s)));const unb64=s=>decodeURIComponent(escape(atob(s.replace(/\n/g,""))));
async function gh(path,opt={}){const r=await fetch("https://api.github.com/repos/"+syncRepo()+"/contents/"+path,Object.assign({},opt,{headers:{Authorization:"Bearer "+syncTok(),Accept:"application/vnd.github+json"},cache:"no-store"}));return r}
async function syncNow(){if(!syncTok()||syncBusy||!navigator.onLine)return;syncBusy=true;try{
 if(!syncSha){const g=await gh("datos.json");if(g.ok)syncSha=(await g.json()).sha;else if(g.status===401||g.status===403){toast("La clave de sincronización no funciona");return}}
 const body={message:"Datos "+new Date().toISOString().slice(0,16),content:b64(JSON.stringify({actualizado:new Date().toISOString(),hoy:TODAY,datos:S},null,1))};if(syncSha)body.sha=syncSha;
 let r=await gh("datos.json",{method:"PUT",body:JSON.stringify(body)});
 if(r.status===409||r.status===422){syncSha=null;const g=await gh("datos.json");if(g.ok){body.sha=(await g.json()).sha;r=await gh("datos.json",{method:"PUT",body:JSON.stringify(body)})}}
 if(r.ok){syncSha=(await r.json()).content.sha;localStorage.setItem(SYNC_LAST,new Date().toISOString());if(view==="reto")render()}}catch(e){}finally{syncBusy=false}}
function scheduleSync(){if(!syncTok())return;clearTimeout(syncT);syncT=setTimeout(syncNow,30000)}
async function syncRestore(){if(!syncTok())return toast("Primero guarda la clave");try{const g=await gh("datos.json");if(!g.ok)return toast("No hay datos guardados en GitHub");const j=JSON.parse(unb64((await g.json()).content));const d=j.datos||{};if(!confirm("¿Sustituir los datos de este móvil por los guardados en GitHub ("+(j.actualizado||"").slice(0,10)+")?"))return;for(const k of Object.keys(S))S[k]=d[k]&&typeof d[k]==="object"?d[k]:{};saveNow();render();toast("Datos recuperados")}catch(e){toast("No se han podido recuperar")}}
function syncCard(){const on=!!syncTok(),last=localStorage.getItem(SYNC_LAST);return `<div class="card"><h3>Conexión con tu entrenador</h3>${on?`<p class="mut">Activada. Tus registros se guardan solos en tu repositorio privado <b>${esc(syncRepo())}</b> y Claude los puede leer. ${last?"Última vez: "+esc(new Date(last).toLocaleString("es-ES",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))+".":""} Las fotos no se suben.</p><div class="row"><button class="pri" data-sync="now">Sincronizar ahora</button><button class="ghost" data-sync="restore">Recuperar desde GitHub</button><button class="ghost" data-sync="off">Desactivar</button></div>`:`<p class="mut">Pega aquí la clave (token) de GitHub. Se queda guardada solo en este móvil.</p><form id="syncform" class="grid2"><input name="repo" value="${esc(syncRepo())}" aria-label="Repositorio privado" style="grid-column:1/-1"><input name="tok" type="password" autocomplete="off" placeholder="github_pat_…" required style="grid-column:1/-1"><button class="pri" style="grid-column:1/-1">Activar</button></form>`}</div>`}
// ---------- pantalla de bienvenida ----------
function nextQuote(){const qs=QUOTES.concat(S.cfg.quotes||[]);let st={};try{st=JSON.parse(localStorage.getItem("planLeire.quotes")||"{}")}catch(e){}
 if(!Array.isArray(st.order)||st.order.length!==qs.length||st.pos>=qs.length){const o=[...qs.keys()];for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}if(st.last!=null&&o[0]===st.last&&o.length>1)[o[0],o[1]]=[o[1],o[0]];st={order:o,pos:0}}
 const idx=st.order[st.pos];st.pos++;st.last=idx;localStorage.setItem("planLeire.quotes",JSON.stringify(st));return qs[idx]}
let splashT=null;
function showSplash(){const el=$("#splash");$("#squote").textContent=nextQuote();el.classList.remove("hide");el.style.display="flex";const bar=$("#sbar");bar.style.transition="none";bar.style.width="0";requestAnimationFrame(()=>requestAnimationFrame(()=>{bar.style.transition="width 6s linear";bar.style.width="100%"}));clearTimeout(splashT);splashT=setTimeout(hideSplash,6000)}
function hideSplash(){clearTimeout(splashT);const el=$("#splash");el.classList.add("hide");setTimeout(()=>{if(el.classList.contains("hide"))el.style.display="none"},500)}
$("#splash").addEventListener("click",e=>{e.stopPropagation();hideSplash()});
let hiddenAt=0;document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")hiddenAt=Date.now();else if(hiddenAt&&Date.now()-hiddenAt>5*60*1000&&QUOTES)showSplash()});
// ---------- arranque ----------
// Registros que Claude añade desde plan.json (se aplican una sola vez por id, sin borrar lo que ya hay)
function applyPatches(p){const done=new Set(S.cfg.patchesDone||[]);let ch=false;for(const pt of p.patches||[]){if(!pt.id||done.has(pt.id))continue;const date=pt.date;const d=S.days[date]=S.days[date]||{};
 if(pt.pasos)d.pasos=true;if(pt.revision)d.revision=true;if(pt.peso)d.peso=pt.peso;
 for(const k of pt.meals||[]){d.meals=d.meals||{};if(!(d.meals[k]&&d.meals[k].st))d.meals[k]=Object.assign({},d.meals[k]||{},{st:"plan"})}
 if(pt.supps){d.supps=d.supps||{};for(const s of supps())d.supps[s.k]=true}
 for(const k of pt.erik||[]){d.erik=d.erik||{};d.erik[k]=true}
 for(const ev of pt.workouts||[]){const wid=date+"_"+ev;const w=S.wlog[wid]||{date,ev};if(!w.status)w.status="hecho";S.wlog[wid]=w}
 done.add(pt.id);ch=true}
 if(ch){S.cfg.patchesDone=[...done];saveNow();if(typeof scheduleSync==="function")scheduleSync()}}
function applyPlan(p){TARGET=p.target;DISHES=p.dishes;WEEK=p.week;MENU_OVR=p.menuOverrides||{};MEAL_TIMES=p.mealTimes;SUPPS=p.supps;SESS=p.sessions;LEVELS=p.runLevels;CINTA_PROT=p.cintaProtocol||"";ASMA=p.asthmaNote||"";EV=p.events;REWARDS=p.rewards;QUOTES=p.quotes;PRESETS=p.presets||[]}
async function loadPlan(){let p=null;try{const r=await fetch("plan.json",{cache:"no-cache"});if(r.ok){p=await r.json();localStorage.setItem(LS_PLAN,JSON.stringify(p))}}catch(e){}
 if(!p){try{p=JSON.parse(localStorage.getItem(LS_PLAN)||"null")}catch(e){}}return p}
(async()=>{
 loadData();
 {const h=new Date().toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"});$("#hdate").textContent=h.charAt(0).toUpperCase()+h.slice(1)}
 const p=await loadPlan();if(!p){$("#view").innerHTML='<div class="warn">No se ha podido cargar el plan. Abre la app con internet una vez.</div>';return}
 applyPlan(p);applyPatches(p);
 showSplash();
 idb=await openIDB();for(const [k,v] of await idbAll())URLS[k]=URL.createObjectURL(v);
 render();
 setTimeout(syncNow,3000);
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
 if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
 // Si la app se queda abierta y cambia el día, refresca "Hoy"
 document.addEventListener("visibilitychange",async()=>{if(document.visibilityState==="visible"){const t=ymd(new Date());if(t!==TODAY)TODAY=t;const np=await loadPlan();if(np){applyPlan(np);applyPatches(np)}render()}});
})();
