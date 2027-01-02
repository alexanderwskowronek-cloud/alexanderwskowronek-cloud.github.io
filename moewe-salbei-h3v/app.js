/* Möwe · die App für Sarah. Bereiche: Heute, Reisen, Wir, Brief.
   Inhalte kommen entschlüsselt aus schloss.js (Quelle: privates Repository), die Karte in weltkarte.js. Alles läuft ohne Server;
   Merkzustände (geöffnete Türchen, Herzen, Gutscheine) bleiben auf dem Gerät. */
(function(){
"use strict";

/* ---------- Grundlagen ---------- */
const $=(s,el=document)=>el.querySelector(s);
const $$=(s,el=document)=>[...el.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const TZ="Europe/Berlin";
const LS_KEY="moewe-advent.v1"; // alter Schlüssel bleibt, damit geöffnete Türchen erhalten bleiben
let store={wunsch:{},vote:{},karteModus:"sehen",opened:{},view:"heute",reiseSeg:"plaene",wirSeg:"gutscheine",brief:null,city:null,cat:"Alle",herz:{},wann:{},eingeloest:{},liste:{},moment:0,zoom:"welt",meine:{},karteEdit:false};
try{const raw=localStorage.getItem(LS_KEY); if(raw) store=Object.assign(store,JSON.parse(raw));}catch(e){}
let liveHook=null;
const save=()=>{try{localStorage.setItem(LS_KEY,JSON.stringify(store));}catch(e){} if(liveHook) liveHook();};

/* Vorschau für Alexander: #datum=2026-12-10 simuliert ein Datum, #alle-tuerchen öffnet alle Türchen. */
const hashDate=(location.hash.match(/datum=(\d{4}-\d{2}-\d{2})/)||[])[1];
const allDoors=/alle-tuerchen/.test(location.hash);
const now=()=>hashDate?new Date(hashDate+"T"+new Date().toTimeString().slice(0,8)):new Date();
const isoOf=d=>new Intl.DateTimeFormat("en-CA",{timeZone:TZ}).format(d);
const isoToday=()=>isoOf(now());
const fmtDay=iso=>new Date(iso+"T12:00:00").toLocaleDateString("de-DE",{day:"numeric",month:"long",year:"numeric"});
const visible=x=>!x.ab||isoToday()>=x.ab;

const A=window.ADVENT, J=window.JOURNEY||[], TRIP=window.TRIP, R=window.REISEN, W=window.WIR, WK=window.WELTKARTE;
const ORTE=window.ORTE||[];
const ZUK=(window.ZUKUNFT||[]).filter(visible);
const PL=(window.PLAENE||{vorschlaege:[]});
const PLAENE=PL.vorschlaege.filter(visible);
/* Alte Neonfarben aus den Daten werden auf die ruhige Palette abgebildet. */
const FARBE={"#002fa7":"#2d3ba8","#e4ff1a":"#b3a6d8","#00c2b8":"#d8697e","#ff2d87":"#e0457f","#ff7a1a":"#d8697e","#b6ff3b":"#b3a6d8","#00e5d4":"#b3a6d8"};
const farbe=c=>FARBE[(c||"").toLowerCase()]||c||"#5b7f4e";
const jById=Object.fromEntries(J.map(c=>[c.id,c]));

let tt; function toast(msg){const el=$("#toast"); el.textContent=msg; el.hidden=false; clearTimeout(tt); tt=setTimeout(()=>el.hidden=true,2400);}
const ico={
  nav:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l18-8-8 18-2-8z"/></svg>',
  link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  heart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  heartFill:'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 5l-7 7 7 7"/></svg>',
  send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12l16-8-6 16-3-6z"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 5l7 7-7 7"/></svg>'
};
const mapsDir=(q,mode)=>"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(q)+"&travelmode="+(mode||"walking");
const mapsSearch=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
function waLink(text){return "https://wa.me/"+(W.whatsapp||"")+"?text="+encodeURIComponent(text);}
/* Abgleich ohne Server: Sarahs Stand reist als Link in der WhatsApp-Nachricht mit (#von-sarah=…).
   Öffnet Alexander den Link in seiner Möwe, zeigt sie genau Sarahs Karte, Herzen und Bewertungen. */
const keys=o=>Object.keys(o||{}).filter(k=>o[k]);
function syncCode(){
  const d={v:1,t:Date.now(),m:keys(store.meine),w:keys(store.wunsch),o:store.vote||{},h:keys(store.herz).filter(k=>!k.startsWith("seen-")),a:store.wann||{}};
  return btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function syncURL(){return new URL("./",location.href).href+"#von-sarah="+syncCode();}
function waSync(text){return waLink(text+"\n\nMein ganzer Stand für deine Möwe (antippen, dann siehst du alles wie ich):\n"+syncURL());}
function syncImport(){
  const m=location.hash.match(/von-sarah=([A-Za-z0-9_-]+)/); if(!m) return;
  try{
    const b=m[1].replace(/-/g,"+").replace(/_/g,"/"), d=JSON.parse(decodeURIComponent(escape(atob(b+"===".slice((b.length+3)%4)))));
    if(d.v!==1) throw 0;
    const set=a=>Object.fromEntries((a||[]).map(k=>[k,true]));
    if(store.syncT&&d.t<store.syncT){toast("Dieser Stand ist älter als der, den du schon hast.");}
    else{
      store.meine=set(d.m); store.wunsch=set(d.w); store.vote=d.o||{}; store.wann=d.a||{};
      const seen=Object.fromEntries(keys(store.herz).filter(k=>k.startsWith("seen-")).map(k=>[k,true]));
      store.herz={...seen,...set(d.h)}; store.syncT=d.t; save(); miniCache=null;
      setTimeout(()=>toast("Sarahs Stand vom "+new Date(d.t).toLocaleString("de-DE",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})+" ist übernommen."),600);
    }
  }catch(e){setTimeout(()=>toast("Dieser Link ließ sich nicht lesen."),600);}
  const rest=location.hash.replace(/#?&?von-sarah=[A-Za-z0-9_-]+/,"").replace(/^#&/,"#");
  try{history.replaceState(null,"",location.pathname+location.search+(rest&&rest!=="#"?rest:""));}catch(e){}
}

/* Live-Abgleich (wenn window.SYNC.url gesetzt ist): ein gemeinsamer Stand für Sarah und Alexander,
   im Browser mit AES-GCM verschlüsselt; der Server sieht nur unlesbare Bytes. Zusammenführung drei-wege pro Eintrag,
   damit gleichzeitige Änderungen auf zwei Handys sich nicht gegenseitig überschreiben. */
const LIVE=(()=>{
  const C=window.SYNC||{}, aus={an:false,jetzt(){}};
  if(!C.url||!C.id||!C.k||!window.crypto||!crypto.subtle) return aus;
  // Erst ab dem echten 24.12. (nicht mit #datum simuliert), damit Testklicks aus der Vorschau nie bei Sarah landen
  let test=false, vorschauGeraet=false; try{test=!!localStorage.getItem("moewe-sync-test"); vorschauGeraet=localStorage.getItem("moewe-vorschau")==="1";}catch(e){}
  if(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin"}).format(new Date())<"2026-12-24"&&!test) return aus;
  const F=["meine","wunsch","vote","wann","herz","eingeloest","liste"];
  const stand=()=>{const o={}; F.forEach(f=>{o[f]={}; Object.entries(store[f]||{}).forEach(([k,v])=>{if(v!=null&&v!==false&&!(f==="herz"&&k.startsWith("seen-"))) o[f][k]=v;});}); return o;};
  const gleich=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const ordne=o=>{const r={}; F.forEach(f=>{r[f]={}; Object.keys((o&&o[f])||{}).sort().forEach(k=>r[f][k]=o[f][k]);}); return r;};
  function merge(basis,lokal,fern){const r={}; F.forEach(f=>{const b=(basis&&basis[f])||{},l=lokal[f]||{},e=fern[f]||{}; r[f]={};
    new Set([...Object.keys(l),...Object.keys(e),...Object.keys(b)]).forEach(k=>{const lv=l[k],ev=e[k],bv=b[k];
      const v=JSON.stringify(lv)!==JSON.stringify(bv)?lv:ev; if(v!==undefined) r[f][k]=v;});}); return ordne(r);}
  const url=C.url.replace(/\/$/,"")+"/v1/"+C.id;
  let schluessel; const key=()=>schluessel||(schluessel=crypto.subtle.importKey("raw",Uint8Array.from(atob(C.k),c=>c.charCodeAt(0)),"AES-GCM",false,["encrypt","decrypt"]));
  async function hole(){const r=await fetch(url,{cache:"no-store"}); if(r.status===404) return null; if(!r.ok) throw new Error("sync:"+r.status);
    const u=new Uint8Array(await r.arrayBuffer()); const t=await crypto.subtle.decrypt({name:"AES-GCM",iv:u.subarray(0,12)},await key(),u.subarray(12));
    return JSON.parse(new TextDecoder().decode(t));}
  async function sende(d){const iv=crypto.getRandomValues(new Uint8Array(12));
    const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(),new TextEncoder().encode(JSON.stringify(d))));
    const b=new Uint8Array(12+c.length); b.set(iv); b.set(c,12);
    const r=await fetch(url,{method:"PUT",body:b,headers:{"Content-Type":"application/octet-stream"}}); if(!r.ok) throw new Error("sync:"+r.status);}
  function uebernimm(s){const seen=Object.fromEntries(keys(store.herz).filter(k=>k.startsWith("seen-")).map(k=>[k,true]));
    F.forEach(f=>store[f]=Object.assign({},s[f]||{})); store.herz={...seen,...store.herz}; miniCache=null; zuletzt=JSON.stringify(stand());}
  function neuZeichnen(){const y=window.scrollY; if($("#sheet")&&!$("#sheet").hidden) return; show(store.view||"heute",{keepScroll:true}); window.scrollTo({top:y});}
  let laeuft=null, nochmal=false, erstes=true;
  async function abgleich(){
    if(laeuft){nochmal=true; return laeuft;}
    laeuft=(async()=>{try{
      const basis=store.syncBasis?ordne(store.syncBasis):null, lokal=ordne(stand());
      const fern=await hole(); const f=fern&&fern.v===2?ordne(fern.s):null;
      let ziel;
      if(!basis&&vorschauGeraet) ziel=f||ordne({}); /* Alexanders Vorschau-Handy: Testklicks verwerfen, gemeinsamer Stand gilt */
      else if(!f) ziel=lokal;
      else if(!basis) ziel=merge({},lokal,f); /* erster Abgleich auf diesem Gerät: Fernstand plus alles Lokale */
      else ziel=merge(basis,lokal,f);
      if(!gleich(ziel,lokal)){uebernimm(ziel); save(); if(!erstes) {neuZeichnen(); toast("Eure Möwe ist auf dem neuesten Stand.");} else neuZeichnen();}
      if(!f||!gleich(ziel,f)) await sende({v:2,t:Date.now(),s:ziel});
      store.syncBasis=ziel; store.syncT=Date.now(); save(); erstes=false;
    }catch(e){/* offline oder Server weg: lokal geht alles weiter, nächster Versuch später */}
    finally{laeuft=null; if(nochmal){nochmal=false; setTimeout(abgleich,300);}}})();
    return laeuft;
  }
  let zuletzt=JSON.stringify(stand()), tm;
  function geaendert(){const j=JSON.stringify(stand()); if(j===zuletzt) return; zuletzt=j; clearTimeout(tm); tm=setTimeout(abgleich,1200);}
  document.addEventListener("visibilitychange",()=>{if(!document.hidden) abgleich();});
  window.addEventListener("online",abgleich);
  setInterval(()=>{if(!document.hidden) abgleich();},30000);
  liveHook=geaendert;
  return {an:true,geaendert,jetzt:abgleich};
})();

/* ---------- Generative Kunst (Majorelle & Salbei, ruhig) ---------- */
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
function sizeCanvas(c){const r=c.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);c.width=Math.max(1,Math.round(r.width*dpr));c.height=Math.max(1,Math.round(r.height*dpr));const x=c.getContext("2d");x.setTransform(dpr,0,0,dpr,0,0);return{x,w:r.width,h:r.height};}
function gables(x,w,h,base,col,r){
  x.fillStyle=col; let px=-4;
  while(px<w){
    const bw=26+r()*30, bh=base+r()*44, steps=2+Math.floor(r()*3), stepH=7+r()*4, sw=bw/(steps*2+1);
    const pts=[[px,h],[px,h-bh]]; let y=h-bh;
    for(let i=0;i<steps;i++){pts.push([px+sw*(i+1),y]); y-=stepH; pts.push([px+sw*(i+1),y]);}
    for(let i=steps-1;i>=0;i--){pts.push([px+bw-sw*(i+1),y]); y+=stepH; pts.push([px+bw-sw*(i+1),y]);}
    pts.push([px+bw,h-bh],[px+bw,h]);
    x.beginPath(); pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b)); x.closePath(); x.fill();
    px+=bw+1+r()*3;
  }
}
function gull(x,cx,cy,s){ // kleine Möwe als geschwungenes „m“
  x.beginPath(); x.moveTo(cx-s,cy); x.quadraticCurveTo(cx-s*.5,cy-s*.7,cx,cy); x.quadraticCurveTo(cx+s*.5,cy-s*.7,cx+s,cy); x.stroke();
}
function compose(c,seed,{sky=true,skyline=true,gulls=false}={}){
  if(!c||!c.getBoundingClientRect().width) return;
  const {x,w,h}=sizeCanvas(c), r=rng(seed);
  const NEON=["#b3a6d8","#f2b8cf","#ffffff","#9aa6ff","#e0457f","#d8697e"];
  const g=x.createLinearGradient(0,0,w*.4,h); g.addColorStop(0,c.dataset.gruen?"#6b5bb0":"#3645b5"); g.addColorStop(1,c.dataset.gruen?"#2e2f33":"#1b246e");
  x.fillStyle=g; x.fillRect(0,0,w,h);
  const n=(sky?7:9)+Math.floor(r()*5);
  for(let i=0;i<n;i++){
    const col=NEON[Math.floor(r()*(sky?NEON.length-1:NEON.length))];
    x.globalAlpha=sky?0.10+r()*0.12:0.18+r()*0.2; x.fillStyle=col; x.strokeStyle=col; x.shadowBlur=0;
    const k=r();
    if(k<.35){x.beginPath();x.arc(r()*w,r()*h*.8,8+r()*Math.min(w,h)*.26,0,Math.PI*2);x.fill();}
    else if(k<.6){x.save();x.translate(r()*w,r()*h);x.rotate((r()-.5)*.6);x.fillRect(-r()*80,-r()*40,30+r()*w*.3,10+r()*h*.22);x.restore();}
    else{x.beginPath();x.arc(r()*w,h*(.3+r()*.5),30+r()*120,Math.PI,Math.PI*2);x.lineWidth=4+r()*7;x.stroke();}
  }
  x.globalAlpha=1; x.shadowBlur=0;
  x.strokeStyle="rgba(255,255,255,.16)"; x.lineWidth=1;
  for(let i=0;i<3;i++){const y=h*(.15+r()*.6);x.beginPath();x.moveTo(0,y);x.lineTo(w,y+(r()-.5)*40);x.stroke();}
  if(skyline) gables(x,w,h,sky?34:h*.12,"rgba(14,20,60,.5)",r);
  if(gulls){x.strokeStyle="rgba(255,255,255,.92)";x.lineWidth=2.2;x.lineCap="round";const m=3+Math.floor(r()*2);for(let i=0;i<m;i++)gull(x,w*(.55+r()*.4),h*(.12+r()*.35),7+r()*9);}

}
function paintArts(root){$$("canvas[data-art]",root).forEach(c=>compose(c,+c.dataset.art,{sky:false,skyline:c.dataset.sky!=="0"}));}

/* ---------- Medien ---------- */
const pObj=p=>typeof p==="string"?{src:p}:p;
/* Medien liegen verschlüsselt vor: Tags tragen data-m, die Quelle setzt hydrate() erst beim Sichtbarwerden. */
const PIX="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const mAttr=(a,v)=>`data-m-${a}="${esc(v)}"`;
function mediaTag(p,{still=false}={}){
  p=pObj(p);
  if(/\.mp4$/i.test(p.src)){
    if(still&&p.poster) return `<img src="${PIX}" ${mAttr("src",p.poster)} alt="${esc(p.cap||"")}">`;
    return `<video ${mAttr("src",p.src)} ${p.poster?mAttr("poster",p.poster):""} muted autoplay loop playsinline preload="metadata" aria-label="${esc(p.cap||"Video")}"></video>`;
  }
  return `<img src="${PIX}" ${mAttr("src",p.src)} alt="${esc(p.cap||"")}">`;
}
const medium=path=>window.moeweMedium?window.moeweMedium(path):Promise.resolve(path);
function hydrateOne(el){
  if(el.dataset.mDone) return; el.dataset.mDone="1";
  if(el.dataset.mPoster) medium(el.dataset.mPoster).then(u=>{el.poster=u;}).catch(()=>{});
  medium(el.dataset.mSrc).then(u=>{el.src=u; if(el.tagName==="VIDEO"){const pr=el.play&&el.play(); if(pr&&pr.catch) pr.catch(()=>{});}}).catch(()=>el.classList.add("m-fehlt"));
}
const io="IntersectionObserver" in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);hydrateOne(e.target);}}),{rootMargin:"600px 0px"}):null;
function hydrate(root=document){$$("[data-m-src]:not([data-m-done]):not([data-m-watch])",root).forEach(el=>{if(io){el.dataset.mWatch="1";io.observe(el);}else hydrateOne(el);});}
let hq=0; new MutationObserver(()=>{if(!hq){hq=1;requestAnimationFrame(()=>{hq=0;hydrate();});}}).observe(document.body,{childList:true,subtree:true});
function photoHTML(list,seed){
  if(list&&list.length) return `<div class="photos ${list.length>1?"two":""}">${list.map(p=>`<figure>${mediaTag(p)}${pObj(p).cap?`<figcaption>${esc(pObj(p).cap)}</figcaption>`:""}</figure>`).join("")}</div>`;
  return `<div class="photos"><canvas data-art="${seed}" aria-hidden="true"></canvas></div>`;
}
function stripHTML(c,seed){
  return `<div class="jstrip">${c.photos&&c.photos.length?c.photos.map(p=>`<figure>${mediaTag(p)}${pObj(p).cap?`<figcaption>${esc(pObj(p).cap)}</figcaption>`:""}</figure>`).join(""):[0,1].map(k=>`<figure><canvas data-art="${seed+k}" aria-hidden="true"></canvas></figure>`).join("")}</div>`;
}

/* ---------- Adventskalender ---------- */
const doorDate=d=>d.date||`${A.year}-12-${String(d.n).padStart(2,"0")}`;
const canOpen=d=>allDoors||isoToday()>=doorDate(d);
const adventStart=()=>doorDate(A.doors[0]);
const adventActive=()=>{const t=isoToday(); return t>=adventStart()&&t<=`${A.year}-12-26`;};
const doorColors=["#e0457f","#f2b8cf","#b3a6d8","#d8697e","#dfe3f8"];
const ORDER=[0,17,5,12,1,22,9,14,3,20,7,24,11,2,19,6,15,10,23,4,13,8,18,21,16];
const SIZE={0:"wide",24:"big",14:"tall",6:"tall",17:"wide"};
function todayDoorCard(){
  const today=isoToday();
  const d=A.doors.find(x=>doorDate(x)===today);
  if(!d) return "";
  const opened=store.opened[d.n];
  return `<div class="today"><canvas data-art="${d.n+900}" aria-hidden="true"></canvas><div class="in">
    <div class="lbl">${d.n===0?"Heute · 1. Advent":"Heute · Türchen "+d.n}</div>
    <h3>${opened?esc(d.title):"Dein Türchen wartet auf dich"}</h3>
    <p>${opened?"Schon geöffnet. Du kannst es jederzeit wieder ansehen.":"Jeden Morgen geht eins auf."}</p>
    <div class="actions"><button class="btn primary" type="button" data-door="${d.n}">${opened?"Nochmal ansehen":"Türchen öffnen"}</button><button class="btn ghostlight" type="button" data-go="wir" data-seg="advent">Alle Türchen</button></div></div></div>`;
}
function doorGridHTML(){
  return ORDER.map(n=>{
    const d=A.doors.find(x=>x.n===n); if(!d) return "";
    const ok=canOpen(d), op=store.opened[n]||(ok&&isoToday()>`${A.year}-12-26`);
    const state=op?"open":ok?"ready":"locked";
    const sub=op?esc(d.kind):ok?"öffnen":new Date(doorDate(d)+"T12:00:00").toLocaleDateString("de-DE",{day:"numeric",month:"short"});
    return `<button class="door ${state} ${SIZE[n]||""}" type="button" style="--dc:${doorColors[n%doorColors.length]}" data-door="${n}" ${ok?"":"aria-disabled=\"true\""} aria-label="Türchen ${n===0?"Vorwort":n}${ok?"":", noch verschlossen"}"><span>${n===0?"★":n}</span><small>${sub}</small></button>`;
  }).join("");
}
function openDoor(n){
  const d=A.doors.find(x=>x.n===n); if(!d) return;
  if(!canOpen(d)){toast("Noch verschlossen. Geduld, kleine Möwe.");return;}
  store.opened[n]=true; save();
  openSheet(`<div class="dkind">${esc(d.kind)}</div>
    <div class="dnum">${n===0?"★":n}</div>
    <h3 id="sheetTitle" class="sheet-h">${esc(d.title)}</h3>
    ${photoHTML(d.photos,n*13+5)}
    <p class="dtext">${esc(d.text)}</p>
    ${d.quote?`<blockquote class="dquote">${esc(d.quote)}</blockquote>`:""}
    ${d.future?`<div class="dfuture">${esc(d.future)}</div>`:""}
    ${d.sig?`<div class="sig">${esc(d.sig)}</div>`:""}`);
  if(store.view==="wir") renderWir(); if(store.view==="heute") renderHeute();
}

/* ---------- Sheet ---------- */
function openSheet(html){$("#sheetBody").innerHTML=html; $("#sheet").hidden=false; document.body.style.overflow="hidden"; paintArts($("#sheet")); $("#sheetClose").focus({preventScroll:true});}
function closeSheet(){$("#sheet").hidden=true; document.body.style.overflow=""; $$("#sheet video").forEach(v=>v.pause()); if(typeof llNachSchliessen==="function") llNachSchliessen();}

/* ---------- Hero ---------- */
function greeting(){
  const h=+(new Intl.DateTimeFormat("en-GB",{hour:"2-digit",hourCycle:"h23",timeZone:TZ}).formatToParts(now()).find(p=>p.type==="hour")||{value:12}).value%24; // Zahl, nicht „18 Uhr“
  if(h>=23||h<5) return ["Kalinychta,","Möwe"];
  if(h<11) return ["Guten Morgen,","kleine Möwe"];
  if(h<18) return ["Hallo,","Möwe"];
  return ["Guten Abend,","Honey"];
}
function setHero(view){
  const t=now();
  const dateTxt=t.toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long",timeZone:TZ});
  const H={
    heute:()=>{const t2=isoToday(); if(t2>="2026-12-24"&&t2<="2026-12-26") return {eye:"Für Sarah · "+dateTxt, h:"Frohe Weihnachten, <em>Sarah</em>", sub:"Deine Möwe ist umgezogen und hat Pläne für 2027 mitgebracht."};
      const [a,b]=greeting(); return {eye:"Für Sarah · "+dateTxt, h:`${a} <em>${b}</em>`, sub:adventActive()?`Advent ${A.year}: jeden Morgen ein Türchen.`:"Unsere Reisen, unsere Geschichten und alles, was noch kommt."};},
    reisen:()=>({eye:"Reisen", h:"Wohin fliegt die <em>Möwe</em>?", sub:"Unser 2027, deine Weltkarte, unsere Reisen."}),
    wir:()=>({eye:"Wir", h:"Alex <em>&amp;</em> Sarah", sub:"Gutscheine, Montagsideen, unsere Sätze, die Liste und der Adventskalender."}),
    brief:()=>({eye:"Brief", h:"Für dich, <em>Sarah</em>", sub:"Briefe zum Wiederlesen."}),
    reise:()=>({eye:"Reisen", h:"Erinnerungen", sub:""})
  };
  const o=(H[view]||H.heute)();
  $("#heroEye").textContent=o.eye; $("#heroH").innerHTML=o.h; $("#heroSub").textContent=o.sub; $("#heroSub").hidden=!o.sub;
  document.body.dataset.view=view;
}
function paintHero(){compose($("#heroArt"),+isoToday().replace(/-/g,"")+7,{sky:true,skyline:false,gulls:true});}

/* ---------- Momente (Fotos aus Türchen und Reisen) ---------- */
const MOMENTE=(()=>{
  const out=[];
  A.doors.forEach(d=>(d.photos||[]).forEach(p=>{p=pObj(p);out.push({p,cap:p.cap,ctx:(d.n?"Türchen "+d.n:"Vorwort")+" · "+d.title,door:d.n});}));
  J.forEach(c=>(c.photos||[]).forEach(p=>{p=pObj(p);if(!out.some(o=>o.p.src===p.src))out.push({p,cap:p.cap,ctx:c.date+" · "+c.place,chap:c.id});}));
  return out.filter(m=>!/Platzhalter/.test(m.cap||""));
})();
function momentOfDay(){
  const seed=+isoToday().replace(/-/g,"")+(store.moment||0)*7919;
  const r=rng(seed); r(); return MOMENTE[Math.floor(r()*MOMENTE.length)];
}

/* ---------- HEUTE ---------- */
/* Tagesplan: nur an seinem Datum, ganz oben auf „Heute“ */
function tagesplanHTML(t,archiv){
  t=t||(window.TAGESPLAENE||[]).find(x=>x.datum===isoToday()); if(!t) return "";
  return `<section class="tagesplan${archiv?" archiv":""}" aria-label="Unser Plan für heute"><div class="tp-kopf"><div class="lbl">${archiv?"Unternommen am "+esc(new Date(t.datum+"T12:00:00").toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long",year:"numeric"})):esc(t.eyebrow||"Heute")}</div><h3>${esc(t.titel)}</h3><p>${esc(t.intro||"")}</p></div>
    <ol class="tp-liste">${t.stationen.map(s=>`<li><span class="tp-zeit">${esc(s.zeit||"")}</span><div class="tp-in"><b>${esc(s.titel)}</b><span class="tp-ort">${esc(s.ort||"")}</span><p>${esc(s.text||"")}</p>
      <span class="tp-links">${s.q?`<a class="linkbtn" href="${mapsDir(s.q,"driving")}" target="_blank" rel="noopener">${ico.pin} Route</a>`:""}${s.url?`<a class="linkbtn" href="${esc(s.url)}" target="_blank" rel="noopener">Mehr ${ico.arrow}</a>`:""}</span></div></li>`).join("")}</ol>
    ${!archiv&&t.extra?`<p class="tp-extra">${esc(t.extra)}</p>`:""}${!archiv&&t.hinweis?`<p class="tp-hinweis">${esc(t.hinweis)}</p>`:""}</section>`;
}
function renderHeute(){
  const parts=[];
  const tp=tagesplanHTML(); if(tp) parts.push(tp);
  if(adventActive()) parts.push(todayDoorCard());
  const surprise=ZUK.find(z=>z.ueberraschung);
  if(surprise&&!store.herz["seen-"+surprise.id]) parts.push(`<button class="surprise" type="button" data-zukunft="${surprise.id}">
    <canvas data-art="5150" data-sky="0" aria-hidden="true"></canvas>
    <span class="in"><span class="lbl">Neu aufgetaucht</span><span class="sh">${esc(surprise.titel)}</span><span class="sp">${esc(surprise.unter||"")}</span><span class="btn primary">Ansehen ${ico.arrow}</span></span></button>`);
  if(PLAENE.length){const n=PLAENE.filter(p=>store.vote[p.id]).length;
    parts.push(`<div class="today"><canvas data-art="2027" aria-hidden="true"></canvas><div class="in"><div class="lbl">${esc(PL.eyebrow||"Unser 2027")}</div><h3>${esc(PL.titel||"Wohin fliegen wir 2027?")}</h3><p>${n?`${n} von ${PLAENE.length} Vorschlägen bewertet.`:esc(PL.unter||"Reisen, Touren, Städte. Du entscheidest.")}</p>
      <div class="actions"><button class="btn primary" type="button" data-go="reisen" data-seg="plaene">${n?"Weiter auswählen":"Jetzt auswählen"}</button><button class="btn ghostlight" type="button" data-go="reisen" data-seg="karte">Deine Weltkarte</button></div></div></div>`);}
  const m=momentOfDay();
  if(m) parts.push(`<section class="moment" aria-label="Moment des Tages"><div class="mhead"><span class="lbl">Moment des Tages</span><button class="linkbtn" type="button" id="nextMoment">Noch einer</button></div>
    <figure>${mediaTag(m.p,{still:true})}<figcaption><b>${esc(m.cap||"")}</b><span>${esc(m.ctx)}</span></figcaption></figure>
    ${m.door!=null?`<button class="linkbtn" type="button" data-door="${m.door}">Die Geschichte dazu ${ico.arrow}</button>`:`<button class="linkbtn" type="button" data-chap="${m.chap}">Zur Reise ${ico.arrow}</button>`}</section>`);
  const together=ORTE.filter(o=>o.art==="gemeinsam").length;
  parts.push(`<button class="tile maptile" type="button" data-go="reisen" data-seg="karte"><span class="tmap">${miniMapSVG()}</span><span class="tt"><b>${together} Orte zusammen</b><span>${R.erlebt.length} Reisen, ${R.ausfluege.length} Ausflüge. Und wohin als Nächstes?</span></span>${ico.arrow}</button>`);
  const open=W.gutscheine.filter(g=>!store.eingeloest[g.id]).length;
  if(open) parts.push(`<button class="tile" type="button" data-go="wir" data-seg="gutscheine"><span class="tico" aria-hidden="true">🎟</span><span class="tt"><b>${open} Gutscheine warten</b><span>Puddingteilchen, Sushi ohne Chichi, IKB 73 …</span></span>${ico.arrow}</button>`);
  const brief=W.briefe.filter(visible)[0];
  if(brief) parts.push(`<button class="tile" type="button" data-go="brief"><span class="tico" aria-hidden="true">✉︎</span><span class="tt"><b>${esc(brief.titel)}</b><span>Dein neuester Brief</span></span>${ico.arrow}</button>`);
  $("#heuteBody").innerHTML=parts.join("");
  paintArts($("#heuteBody"));
}

/* ---------- Weltkarte ---------- */
const EQ={A1:1.340264,A2:-0.081106,A3:0.000893,A4:0.003796,M:Math.sqrt(3)/2};
function project(lon,lat){
  const l=lon*Math.PI/180,p=lat*Math.PI/180,t=Math.asin(EQ.M*Math.sin(p)),t2=t*t,t6=t2*t2*t2;
  const x=l*Math.cos(t)/(EQ.M*(EQ.A1+3*EQ.A2*t2+t6*(7*EQ.A3+9*EQ.A4*t2)));
  const y=t*(EQ.A1+EQ.A2*t2+t6*(EQ.A3+EQ.A4*t2));
  return [WK.tx+WK.k*x, WK.ty-WK.k*y];
}
const CONT={eu:"Europa",af:"Afrika",as:"Asien",na:"Nordamerika",sa:"Südamerika",oc:"Ozeanien"};
const ASPECT=1.7;
function boxOfGeo(a,b){const p=project(a[0],a[1]),q=project(b[0],b[1]),s=project(a[0],b[1]),u=project(b[0],a[1]);const xs=[p[0],q[0],s[0],u[0]],ys=[p[1],q[1],s[1],u[1]];return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];}
function fitBox([x,y,w,h],pad=.06){x-=w*pad;y-=h*pad;w*=1+2*pad;h*=1+2*pad;if(w/h>ASPECT){const nh=w/ASPECT;y-=(nh-h)/2;h=nh;}else{const nw=h*ASPECT;x-=(nw-w)/2;w=nw;}return [x,y,w,h];}
const ZOOMS={welt:fitBox([0,0,WK.w,WK.h],0),nah:fitBox(boxOfGeo([2.55,50.75],[7.75,52.5]),.05)};
Object.entries(WK.zoom).forEach(([k,b])=>ZOOMS[k]=fitBox(b));
const ZLABEL={welt:"Welt",eu:"Europa",nah:"Unsere Ecke",na:"Nordamerika",sa:"Südamerika",af:"Afrika",as:"Asien",oc:"Ozeanien"};
function allPins(){
  const pins=ORTE.map(o=>({...o}));
  ZUK.forEach(z=>{if(z.ort)pins.push({n:z.ort.n,lon:z.ort.lon,lat:z.ort.lat,art:"idee",zukunft:z.id});});
  PLAENE.forEach(z=>{if(z.lon!=null)pins.push({n:z.titel,lon:z.lon,lat:z.lat,art:"idee",plan:z.id});});
  return pins.map(p=>{const [x,y]=project(p.lon,p.lat);return {...p,x,y};});
}
const PINS=allPins();
const homeLand=(ORTE.find(o=>o.art==="zuhause")||{}).land;
const visitedLand=(()=>{const m={};PINS.forEach(p=>{if(!p.land||p.land===homeLand)return;if(p.art==="gemeinsam")m[p.land]="gemeinsam";else if(p.art==="sarah"&&!m[p.land])m[p.land]="sarah";});return m;})();
/* Sarah trägt ihre Länder selbst ein: store.meine[ISO]=true (bleibt auf dem Gerät, per WhatsApp an Alexander). */
const landArt=iso=>visitedLand[iso]==="gemeinsam"?"gemeinsam":(visitedLand[iso]||(store.meine||{})[iso])?"sarah":(store.wunsch||{})[iso]?"wunsch":"";
const landName=Object.fromEntries(WK.countries.map(c=>[c.i,c.n]));
function countryPaths(cls=""){return WK.countries.map(c=>`<path d="${c.d}" data-c="${c.c||""}" data-i="${c.i}" class="${cls}${landArt(c.i)?" v-"+landArt(c.i):""}"><title>${esc(c.n)}</title></path>`).join("");}
let miniCache=null;
function miniMapSVG(){
  if(miniCache) return miniCache;
  const b=fitBox(boxOfGeo([-11,35],[30,62]),0);
  miniCache=`<svg viewBox="${b.join(" ")}" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><g class="land">${WK.countries.filter(c=>c.c==="eu"||c.c==="af"||c.c==="as").map(c=>`<path d="${c.d}" class="${landArt(c.i)?"v-"+landArt(c.i):""}"/>`).join("")}</g>${PINS.filter(p=>p.art!=="zuhause").map(p=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.1" class="pin p-${p.art}"/>`).join("")}</svg>`;
  return miniCache;
}
let vb=null, mapEl=null, animId=0;
function buildMap(){
  const host=$("#worldmap"); if(!host) return;
  host.innerHTML=`<svg id="wmSvg" role="img" aria-label="Weltkarte mit unseren Orten" preserveAspectRatio="xMidYMid meet">
    <defs><pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="rgba(255,255,255,.10)"/></pattern></defs>
    <rect x="-2000" y="-2000" width="6000" height="6000" fill="url(#dots)"/>
    <g class="land">${countryPaths()}</g><g class="pins" id="wmPins"></g><g class="labels" id="wmLabels"></g></svg>
    <div class="bubble" id="wmBubble" hidden></div>`;
  mapEl=$("#wmSvg");
  vb=[...ZOOMS[store.zoom]||ZOOMS.welt];
  applyVB(); drawPins();
  mapEl.addEventListener("click",onMapClick);
}
function applyVB(){mapEl.setAttribute("viewBox",vb.map(v=>v.toFixed(2)).join(" "));}
function pxPerUnit(){const r=mapEl.getBoundingClientRect();return Math.min(r.width/vb[2],r.height/vb[3])||1;}
function drawPins(){
  const u=1/pxPerUnit(), z=store.zoom, near=z==="nah", world=z==="welt";
  const order={zuhause:0,sarah:1,wunsch:2,gemeinsam:3,idee:4};
  const pins=[...PINS].sort((a,b)=>order[a.art]-order[b.art]);
  const base=world?2.6:near?6:4.2;
  $("#wmPins").innerHTML=pins.map(p=>{
    const r=(p.art==="zuhause"?.8:p.art==="idee"?1.25:1)*base*u;
    const ring=!world&&(p.art==="wunsch"||p.art==="idee")?`<circle class="ring" cx="${p.x}" cy="${p.y}" r="${r*1.9}" style="stroke-width:${1.6*u}"/>`:"";
    return `<g class="pin p-${p.art}" data-pin="${PINS.indexOf(p)}" tabindex="0" role="button" aria-label="${esc(p.n)}">${ring}<circle class="dotc" cx="${p.x}" cy="${p.y}" r="${r}" style="stroke-width:${(world?1:1.6)*u}"/><circle class="hit" cx="${p.x}" cy="${p.y}" r="${Math.max(r*2.2,9*u)}"/></g>`;
  }).join("");
  $("#wmPins").insertAdjacentHTML("afterbegin",LAENDER.filter(l=>l.klein&&landArt(l.i)).map(l=>{const a=landArt(l.i),[x,y]=l.klein,r=(world?1.9:3)*u;
    return `<circle class="klein k-${a}" cx="${x}" cy="${y}" r="${r}" style="stroke-width:${1.2*u}"><title>${esc(l.n)}</title></circle>`;}).join(""));
  const off={r:[9,4,"start"],l:[-9,4,"end"],t:[0,-10,"middle"],b:[0,17,"middle"]};
  $("#wmLabels").innerHTML=near?pins.filter(p=>p.art==="gemeinsam"||p.art==="zuhause").map(p=>{const [dx,dy,a]=off[p.lp||"r"];return `<text x="${p.x+dx*u}" y="${p.y+dy*u}" text-anchor="${a}" style="font-size:${12.5*u}px;stroke-width:${3.2*u}px">${esc(p.n)}</text>`;}).join(""):"";
}
function zoomTo(key,{instant=false}={}){
  const target=ZOOMS[key]; if(!target) return;
  store.zoom=key; save(); $("#wmBubble").hidden=true;
  $$("#zoomChips .fchip").forEach(b=>b.setAttribute("aria-pressed",b.dataset.zoom===key));
  const from=[...vb], t0=performance.now(), dur=instant||matchMedia("(prefers-reduced-motion: reduce)").matches?0:650, id=++animId;
  const step=t=>{if(id!==animId)return;const k=dur?Math.min(1,(t-t0)/dur):1, e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
    vb=from.map((v,i)=>v+(target[i]-v)*e); applyVB(); if(k<1)requestAnimationFrame(step); else {drawPins(); renderPlaceList();}};
  if(dur) {$("#wmLabels").innerHTML=""; requestAnimationFrame(step);} else step(t0);
}
function onMapClick(ev){
  const pinG=ev.target.closest("[data-pin]");
  if(pinG){showBubble(PINS[+pinG.dataset.pin]);return;}
  const path=ev.target.closest("path[data-c]"); if(!path) return;
  const c=path.dataset.c, iso=path.dataset.i;
  if(store.karteModus&&store.karteModus!=="sehen"){toggleLand(path,iso);return;}
  if(store.zoom==="welt"&&c) zoomTo(c);
  else if(store.zoom==="eu"&&["NL","BE","LU","DE"].includes(iso)) zoomTo("nah");
  else if(c&&store.zoom!==c&&!(store.zoom==="nah"&&c==="eu")) zoomTo(c);
}
function showBubble(p){
  const b=$("#wmBubble"), r=mapEl.getBoundingClientRect(), host=$("#worldmap").getBoundingClientRect(), s=pxPerUnit();
  const ox=(r.width-vb[2]*s)/2, oy=(r.height-vb[3]*s)/2;
  const x=ox+(p.x-vb[0])*s+(r.left-host.left), y=oy+(p.y-vb[1])*s+(r.top-host.top);
  const lab={zuhause:"Zuhause",gemeinsam:"Zusammen dort",sarah:"Sarah war hier",wunsch:"Wunschziel",idee:"Reiseidee"}[p.art];
  let act="";
  if(p.reise) act=`<button class="linkbtn" type="button" data-reise="${p.reise}">Zur Reise ${ico.arrow}</button>`;
  if(p.plan) act=`<button class="linkbtn" type="button" data-plan="${p.plan}">Zum Vorschlag ${ico.arrow}</button>`;
  else if(p.idee||p.zukunft) act=`<button class="linkbtn" type="button" data-go="reisen" data-seg="naechstes">Ansehen ${ico.arrow}</button>`;
  b.innerHTML=`<b>${esc(p.n)}</b><span>${lab}</span>${act}`;
  b.hidden=false;
  const bw=b.offsetWidth; b.style.left=Math.max(6,Math.min(host.width-bw-6,x-bw/2))+"px"; b.style.top=Math.max(6,y-b.offsetHeight-14)+"px";
}
function toggleLand(path,iso){
  const will=store.karteModus==="will", key=will?"wunsch":"meine";
  store[key]=store[key]||{};
  if(!will&&visitedLand[iso]){toast(`${landName[iso]||iso} ist schon eingetragen`);return;}
  if(will&&(visitedLand[iso]==="gemeinsam")){toast(`In ${landName[iso]||iso} waren wir schon zusammen`);return;}
  if(store[key][iso]) delete store[key][iso]; else store[key][iso]=true;
  save();
  path.classList.remove("v-sarah","v-gemeinsam","v-wunsch"); const a=landArt(iso); if(a) path.classList.add("v-"+a);
  const n=landName[iso]||iso;
  toast(store[key][iso]?(will?`${n}: Da will ich hin`:`${n} eingetragen`):`${n} wieder entfernt`);
  miniCache=null; renderPlaceList(); renderStats();
}
/* Länderliste zum Abhaken: alle Länder der Karte plus kleine Inselstaaten, die auf der Karte zu klein sind (dort als Punkt). */
const KLEIN=[["SG","Singapur","as",103.82,1.35],["BH","Bahrain","as",50.56,26.07],["MV","Malediven","as",73.22,3.2],["HK","Hongkong","as",114.17,22.32],["MO","Macau","as",113.55,22.2],
 ["SC","Seychellen","af",55.49,-4.68],["MU","Mauritius","af",57.55,-20.35],["KM","Komoren","af",43.87,-11.88],["CV","Kap Verde","af",-23.6,15.1],["ST","São Tomé und Príncipe","af",6.61,0.19],
 ["BB","Barbados","na",-59.54,13.19],["GD","Grenada","na",-61.68,12.12],["LC","St. Lucia","na",-60.98,13.91],["VC","St. Vincent und die Grenadinen","na",-61.2,13.25],["AG","Antigua und Barbuda","na",-61.8,17.06],
 ["KN","St. Kitts und Nevis","na",-62.78,17.36],["DM","Dominica","na",-61.37,15.41],
 ["TO","Tonga","oc",-175.2,-21.18],["WS","Samoa","oc",-172.1,-13.76],["KI","Kiribati","oc",-157.36,1.87],["TV","Tuvalu","oc",179.2,-8.52],["NR","Nauru","oc",166.93,-0.52],["PW","Palau","oc",134.58,7.51],
 ["MH","Marshallinseln","oc",171.18,7.13],["FM","Mikronesien","oc",158.16,6.92]];
const OHNE=new Set(["TF","CY-N","SO-S","EH","AX","GG","JE","IM"]);
const LL_NAME={SZ:"Eswatini (Swasiland)",GB:"Großbritannien",US:"USA",CD:"Kongo, Dem. Rep."};
const LL_AUCH={GB:"england schottland wales nordirland vereinigtes konigreich uk london",US:"vereinigte staaten amerika usa new york",NL:"holland",AE:"dubai abu dhabi vae emirate",CZ:"tschechische republik",KR:"korea seoul",MM:"birma burma",CI:"elfenbeinkuste",VA:"vatikan rom",BY:"weissrussland",MK:"mazedonien",TL:"timor",TR:"turkei istanbul",CV:"kapverden",DO:"dom rep",FO:"faroer",CH:"schweiz"};
KLEIN.forEach(([i,n])=>{landName[i]=n;});
const LAENDER=[...WK.countries.filter(c=>c.c&&!OHNE.has(c.i)).map(c=>({i:c.i,n:LL_NAME[c.i]||c.n,c:c.c})),...KLEIN.map(([i,n,c,lon,lat])=>({i,n,c,klein:project(lon,lat)}))]
  .sort((a,b)=>a.n.localeCompare(b.n,"de"));
const KONT_REIHE=[["eu","Europa"],["as","Asien"],["af","Afrika"],["na","Nord- & Mittelamerika"],["sa","Südamerika"],["oc","Ozeanien"]];
const normiere=t=>String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ß/g,"ss");
let llKont="alle", llGeaendert=false;
function llStatus(i){if(i===homeLand) return "zuhause"; if(visitedLand[i]==="gemeinsam") return "zusammen"; if(visitedLand[i]) return "reise"; return "";}
function llZeile(l){
  const st=llStatus(l.i), war=!!(st||(store.meine||{})[l.i]), will=!!(store.wunsch||{})[l.i];
  const tag={zuhause:"Zuhause",zusammen:"Mit mir",reise:"Schon drin"}[st]||"";
  return `<li data-n="${esc(normiere(l.n+" "+(LL_AUCH[l.i]||"")))}"><span class="ll-n">${esc(l.n)}${tag?`<small>${tag}</small>`:""}</span>
    <button type="button" class="ll-b ll-war" data-llwar="${l.i}" aria-pressed="${war}" ${st?"disabled":""} aria-label="${esc(l.n)}: Hier war ich">${ico.check}</button>
    ${st==="zuhause"?`<span class="ll-b ll-leer"></span>`:`<button type="button" class="ll-b ll-will" data-llwill="${l.i}" aria-pressed="${will}" aria-label="${esc(l.n)}: Da will ich hin">${will?ico.heartFill:ico.heart}</button>`}</li>`;
}
function llZaehler(){
  const war=new Set([...Object.keys(visitedLand),...keys(store.meine)]).size, will=keys(store.wunsch).length;
  const el=$("#llCount"); if(el) el.innerHTML=`<b>${war}</b> Länder bereist · <b>${will}</b> auf der Wunschliste`;
  KONT_REIHE.forEach(([k])=>{const h=$(`#ll-${k} .ll-zahl`); if(h){const ls=LAENDER.filter(l=>l.c===k); h.textContent=`${ls.filter(l=>llStatus(l.i)||(store.meine||{})[l.i]).length} von ${ls.length}`;}});
}
function oeffneLaenderliste(){
  llKont="alle"; llGeaendert=false;
  openSheet(`<h3 id="sheetTitle" class="sheet-h">Meine Länder</h3>
    <p class="ll-intro">Hake einfach ab, wo du schon warst. Mit dem Herz markierst du, wo du mit mir hinwillst. Beides erscheint sofort auf deiner Weltkarte.</p>
    <div class="ll-kopf"><input type="search" id="llSuche" placeholder="Land suchen, z. B. Island" autocomplete="off" enterkeyhint="search" aria-label="Land suchen">
      <p class="ll-count" id="llCount" aria-live="polite"></p>
      <div class="filters scroller" id="llKont" role="group" aria-label="Kontinent">${[["alle","Alle"],...KONT_REIHE].map(([k,l])=>`<button class="fchip" type="button" data-llkont="${k}" aria-pressed="${k==="alle"}">${k==="na"?"Nord- & Mittelam.":l}</button>`).join("")}</div>
      <div class="ll-legende" aria-hidden="true"><span>${ico.check} war ich</span><span>${ico.heart} will ich hin</span></div></div>
    <div id="llListe">${KONT_REIHE.map(([k,l])=>`<section class="ll-sec" id="ll-${k}" data-k="${k}"><h4>${l}<span class="ll-zahl"></span></h4><ul class="ll">${LAENDER.filter(x=>x.c===k).map(llZeile).join("")}</ul></section>`).join("")}
      <p class="note ll-nix" id="llNix" hidden>Kein Land gefunden. Vielleicht anders geschrieben?</p></div>
    <button class="btn primary ll-fertig" type="button" data-llfertig>Fertig, zur Karte</button>`);
  llZaehler();
}
function llFilter(){
  const q=normiere(($("#llSuche")||{}).value||"").trim(); let treffer=0;
  $$("#llListe .ll-sec").forEach(sec=>{
    const an=llKont==="alle"||sec.dataset.k===llKont; let n=0;
    $$("li",sec).forEach(li=>{const ok=an&&(!q||li.dataset.n.includes(q)); li.hidden=!ok; if(ok)n++;});
    sec.hidden=!n; treffer+=n;
  });
  $("#llNix").hidden=!!treffer;
}
function llNachSchliessen(){
  if(!llGeaendert) return; llGeaendert=false; miniCache=null;
  if(mapEl&&mapEl.isConnected){$$("#wmSvg path[data-i]").forEach(p=>{p.classList.remove("v-sarah","v-gemeinsam","v-wunsch"); const a=landArt(p.dataset.i); if(a)p.classList.add("v-"+a);}); drawPins(); renderPlaceList(); renderStats();}
  else if(store.view==="heute") renderHeute();
}
const namen=o=>Object.keys(o||{}).map(i=>landName[i]||i).sort((a,b)=>a.localeCompare(b,"de"));
function meineText(){
  const war=namen(store.meine), will=namen(store.wunsch);
  let t="Hallo Honey, das ist meine Möwe-Weltkarte:";
  if(war.length) t+=`\n\nHier war ich schon:\n${war.map(x=>"• "+x).join("\n")}`;
  if(will.length) t+=`\n\nDa will ich mit dir hin:\n${will.map(x=>"• "+x).join("\n")}`;
  return t;
}
function renderStats(){
  const el=$("#mapStats"); if(!el) return;
  const together=new Set(PINS.filter(p=>p.art==="gemeinsam"&&p.land).map(p=>p.land)).size;
  const war=new Set([...Object.keys(visitedLand),...Object.keys(store.meine||{})]).size;
  el.innerHTML=`<div><b>${together}</b><span>Länder zusammen</span></div><div><b>${war}</b><span>Länder bereist</span></div><div><b>${Object.keys(store.wunsch||{}).length}</b><span>Wunschländer markiert</span></div>`;
}
function pinsInView(){const [x,y,w,h]=ZOOMS[store.zoom]||ZOOMS.welt;return PINS.filter(p=>p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h);}
function renderPlaceList(){
  const el=$("#placeList"); if(!el) return;
  const pins=pinsInView();
  const g=a=>pins.filter(p=>p.art===a);
  const sec=(title,arr,cls)=>arr.length?`<div class="plgroup"><h4><i class="dot p-${cls}"></i>${title}</h4><p>${arr.map(p=>p.reise?`<button class="plink" type="button" data-reise="${p.reise}">${esc(p.n)}</button>`:esc(p.n)).join(" · ")}</p></div>`:"";
  const cont=store.zoom==="nah"?"eu":store.zoom;
  const heartable=CONT[cont];
  const meine=namen(store.meine), will=namen(store.wunsch);
  const meinTeil=(store.karteModus!=="sehen"||meine.length||will.length)?`<div class="plgroup"><h4><i class="dot p-sarah"></i>Hier war ich${meine.length?` (${meine.length})`:""}</h4><p>${meine.length?meine.map(esc).join(" · "):"Noch keins eingetragen. Am einfachsten über „Länder aus der Liste abhaken“."}</p></div>
    <div class="plgroup"><h4><i class="dot p-wunsch"></i>Da will ich hin${will.length?` (${will.length})`:""}</h4><p>${will.length?will.map(esc).join(" · "):"Noch keins. In der Liste mit dem Herz markieren."}</p>${meine.length||will.length?`<a class="btn small primary" href="${waSync(meineText())}" target="_blank" rel="noopener">${ico.send}An Alexander schicken</a>`:""}</div>`:"";
  el.innerHTML=meinTeil+sec("Zusammen dort",g("gemeinsam"),"gemeinsam")+sec("Sarah war hier",g("sarah"),"sarah")+sec("Ideen und Vorschläge",[...g("wunsch"),...g("idee")].map(p=>p),"wunsch")+
    (pins.length?"":`<p class="note">Hier steckt noch keine Nadel. Vielleicht wird es Zeit?</p>`)+
    (heartable?`<button class="btn small heartbtn ${store.herz["k-"+cont]?"on":""}" type="button" data-herz="k-${cont}">${store.herz["k-"+cont]?ico.heartFill:ico.heart}${store.herz["k-"+cont]?`${CONT[cont]} steht auf meiner Liste`:`${CONT[cont]}: Da will ich hin`}</button>`:"");
}

/* ---------- REISEN ---------- */
function segFokus(id){const sg=$("#"+id), b=sg&&sg.querySelector('[aria-selected="true"]'); if(b) sg.scrollLeft=b.offsetLeft-(sg.clientWidth-b.offsetWidth)/2;}
function segHTML(id,opts,cur){return `<div class="seg" role="tablist" id="${id}">${opts.map(([k,l])=>`<button type="button" role="tab" aria-selected="${k===cur}" data-${id}="${k}">${l}</button>`).join("")}</div>`;}
const MODUS={sehen:"Tippe auf einen Kontinent oder eine Nadel.",war:"Tippe auf jedes Land, in dem du schon warst. Für kleine Länder erst einen Kontinent wählen.",will:"Tippe auf die Länder, in die du mit mir willst."};
function reiseSegs(){const s=[]; if(PLAENE.length) s.push(["plaene",PL.kurz||"2027"]); s.push(["karte","Weltkarte"],["spontan","Spontan"],["erlebt","Erlebt"],["naechstes","Um die Ecke"],["tipps","Tipps"]); return s;}
function renderReisen(){
  const segs=reiseSegs();
  if(!segs.some(s=>s[0]===store.reiseSeg)) store.reiseSeg=segs[0][0];
  $("#reisenBody").innerHTML=`${segHTML("rseg",segs,store.reiseSeg)}<div id="reiseSegBody"></div>`;
  segFokus("rseg");
  renderReiseSeg();
}
function mapHTML(){
  const zk=["welt","eu","nah","na","sa","af","as","oc"], m=store.karteModus||"sehen";
  return `
    <section class="mapcard ${m!=="sehen"?"editing":""} ${m==="will"?"will":""}"><div class="maphead"><h2>Deine Welt</h2><p class="sub" id="mapSub">${MODUS[m]}</p>
        <button class="btn primary ll-open" type="button" data-llopen>${ico.check} Länder aus der Liste abhaken</button>
        <div class="modes" role="group" aria-label="Kartenmodus">${[["sehen","Ansehen"],["war","Hier war ich"],["will","Da will ich hin"]].map(([k,l])=>`<button type="button" data-modus="${k}" aria-pressed="${m===k}">${l}</button>`).join("")}</div></div>
      <div class="worldmap" id="worldmap"></div>
      <div class="filters scroller" id="zoomChips">${zk.map(k=>`<button class="fchip" type="button" data-zoom="${k}" aria-pressed="${store.zoom===k}">${ZLABEL[k]}</button>`).join("")}</div>
      <div class="legend"><span><i class="dot p-gemeinsam"></i>Zusammen</span><span><i class="dot p-sarah"></i>Hier war ich</span><span><i class="dot p-wunsch"></i>Wunsch & Vorschläge</span><span><i class="dot p-zuhause"></i>Zuhause</span></div>
      <div class="stats" id="mapStats"></div>
      <div id="placeList" class="placelist"></div></section>${wandkarteHTML()}`;
}
function wandkarteHTML(){
  const w=(window.REISEN||{}).wandkarte; if(!w) return "";
  return `<figure class="wandkarte"><img src="${PIX}" ${mAttr("src",w.src)} alt="${esc(w.alt||"Deine Weltkarte an der Wand")}" loading="lazy">
    <figcaption><b>${esc(w.titel||"Deine Weltkarte zu Hause")}</b>${esc(w.text||"")}</figcaption></figure>`;
}
function renderReiseSeg(){
  const el=$("#reiseSegBody"); const s=store.reiseSeg;
  if(s==="karte"){el.innerHTML=mapHTML(); buildMap(); renderPlaceList(); renderStats(); return;}
  if(s==="plaene"){renderPlaene(el); paintArts(el); return;}
  if(s==="spontan"){
    const T=(window.TAGESPLAENE||[]).slice().sort((a,b)=>b.datum.localeCompare(a.datum)), h=isoToday();
    const heute=T.filter(t=>t.datum===h), kommend=T.filter(t=>t.datum>h).reverse(), alt=T.filter(t=>t.datum<h);
    el.innerHTML=`<h2>Spontan</h2><p class="sub">Unsere Unternehmungen aus dem Moment heraus. Der Plan für heute steht ganz oben, danach bleibt jeder Tag hier als Erinnerung.</p>
      ${heute.map(t=>tagesplanHTML(t)).join("")||`<p class="note">Heute steht noch nichts an. Lust auf etwas Spontanes? Schau bei „Um die Ecke“ oder schreib mir.</p>`}
      ${kommend.length?`<h2>Demnächst</h2>${kommend.map(t=>tagesplanHTML(t)).join("")}`:""}
      ${alt.length?`<h2>Schon unternommen</h2>${alt.map(t=>tagesplanHTML(t,true)).join("")}`:""}`;
    return;
  }
  if(s==="erlebt"){
    el.innerHTML=`<div class="trips">${R.erlebt.map(tripCard).join("")}</div>
      <h2>Ausflüge</h2><div class="trips small">${R.ausfluege.map(tripCard).join("")}</div>`;
  } else if(s==="naechstes"){
    el.innerHTML=`${ZUK.map(futureCard).join("")}
      <h2>${ZUK.length?"Und dazu":"Ausflüge um die Ecke"}</h2><p class="sub">Kleine Ausflüge für zwischendurch. Markiere mit einem Herz, worauf du Lust hast, und schick mir deine Liste.</p>
      <div class="ideas">${R.ideen.map(ideaCard).join("")}</div>
      ${shareBox()}`;
  } else {
    renderTips(el);
  }
  paintArts(el);
}
/* ---------- Unser 2027: Vorschläge zum Auswählen ---------- */
const PKAT={gravel:"Rad & Gravel",stadt:"Städtereise",reise:"Reise",tag:"Tagesausflug",erlebnis:"Erlebnis"};
function renderPlaene(el){
  const kats=["alle",...new Set(PLAENE.map(p=>p.kat))];
  if(!kats.includes(store.planKat)) store.planKat="alle";
  const list=PLAENE.filter(p=>store.planKat==="alle"||p.kat===store.planKat);
  const n=PLAENE.filter(p=>store.vote[p.id]).length;
  el.innerHTML=`<h2>${esc(PL.titel||"Unser 2027")}</h2><p class="sub">${esc(PL.text||"")}</p>
    <div class="progress"><i><b style="width:${Math.round(n/PLAENE.length*100)}%"></b></i><span>${n} / ${PLAENE.length}</span></div>
    <div class="filters scroller">${kats.map(k=>`<button class="fchip small" type="button" data-pkat="${k}" aria-pressed="${store.planKat===k}">${k==="alle"?"Alle":esc(PKAT[k]||k)}</button>`).join("")}</div>
    ${list.map(planCard).join("")}
    ${planShare()}`;
}
function planCard(p,i){
  const v=store.vote[p.id];
  const facts=(p.fakten||[]).map(([a,b])=>`<span><b>${esc(a)}</b> ${esc(b)}</span>`).join("");
  return `<article class="plan k-${p.kat} ${v?"v-"+v:""}" id="p-${p.id}"><div class="pimg">${p.bild?`<img src="${PIX}" ${mAttr("src",p.bild)} alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`:`<canvas data-art="${3000+i*37}" ${p.kat==="gravel"?"data-gruen=\"1\"":""} aria-hidden="true"></canvas>`}<span class="pk">${esc(PKAT[p.kat]||p.kat)}${p.dauer?" · "+esc(p.dauer):""}</span></div>
    <div class="pb"><h3>${esc(p.titel)}</h3><div class="po">${esc(p.ort)}${p.wann?" · "+esc(p.wann):""}</div>
    ${facts?`<div class="facts">${facts}</div>`:""}
    <p>${esc(p.text)}</p>
    ${p.chat?`<div class="chat">${esc(p.chat)}</div>`:""}
    ${p.link?`<div class="actions"><a class="btn small" href="${esc(p.link)}" target="_blank" rel="noopener">${ico.link}Mehr dazu</a></div>`:""}
    <div class="votes" role="group" aria-label="Wie findest du das?">${[["nein","Eher nicht"],["herz","♥ Unbedingt"],["ja","Ja, gern"]].map(([k,l])=>`<button type="button" data-vote="${p.id}:${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div></div></article>`;
}
function planLines(){
  const h=PLAENE.filter(p=>store.vote[p.id]==="herz"), j=PLAENE.filter(p=>store.vote[p.id]==="ja");
  const out=[]; if(h.length) out.push("Unbedingt:",...h.map(p=>"• "+p.titel)); if(j.length) out.push((h.length?"\n":"")+"Ja, gern:",...j.map(p=>"• "+p.titel));
  return out;
}
function planShare(){
  const l=planLines();
  return `<div class="share"><h4>Deine Auswahl für 2027</h4>${l.length?`<p>${l.map(esc).join("<br>")}</p><a class="btn primary" href="${waSync("Hallo Honey, das ist meine Auswahl für 2027 aus der Möwe:\n\n"+l.join("\n"))}" target="_blank" rel="noopener">${ico.send}An Alexander schicken</a>`:`<p class="note">Noch nichts ausgewählt. Bewerte die Vorschläge oben, dann kannst du mir deine Auswahl schicken.</p>`}</div>`;
}
function tripCard(t){
  return `<button class="trip" type="button" data-reise="${t.id}" style="--tc:${farbe(t.farbe)}"><img src="${PIX}" ${mAttr("src",t.cover)} alt=""><span class="tin"><span class="tz">${esc(t.zeit)}</span><span class="th">${esc(t.titel)}</span><span class="to">${esc(t.orte)}</span></span></button>`;
}
function futureCard(z){
  store.herz["seen-"+z.id]=true; save();
  const on=store.herz["z-"+z.id];
  return `<article class="future" id="z-${z.id}">
    <div class="fart"><canvas data-art="5150" data-sky="0" aria-hidden="true"></canvas><div class="fin"><span class="lbl">Reiseidee</span><h3>${esc(z.titel)}</h3><p>${esc(z.unter||"")}</p></div></div>
    <div class="fbody"><p>${esc(z.text)}</p>
    ${z.anreise?`<div class="tip"><b>Anreise</b>${esc(z.anreise)}</div>`:""}
    ${(z.ideen||[]).map(g=>`<div class="fgroup"><h4>${esc(g.gruppe)}</h4><ul>${g.punkte.map(p=>`<li><b>${esc(p.t)}</b><span>${esc(p.d)}</span></li>`).join("")}</ul></div>`).join("")}
    ${z.wann&&z.wann.length?`<div class="fgroup"><h4>Wann passt es dir?</h4><div class="wann">${z.wann.map(w=>`<button type="button" class="wopt" aria-pressed="${store.wann[z.id]===w.id}" data-wann="${z.id}:${w.id}"><b>${esc(w.t)}</b><span>${esc(w.d)}</span></button>`).join("")}</div></div>`:""}
    <button class="btn heartbtn big ${on?"on":""}" type="button" data-herz="z-${z.id}">${on?ico.heartFill:ico.heart}${on?"Da will ich hin!":"Das will ich"}</button>
    </div></article>`;
}
function ideaCard(i){
  const on=store.herz[i.id];
  return `<div class="idea"><div><span class="ia">${esc(i.art)} · ${esc(i.ort)}</span><h4>${esc(i.titel)}</h4><p>${esc(i.text)}</p></div>
    <button class="hbtn ${on?"on":""}" type="button" data-herz="${i.id}" aria-pressed="${!!on}" aria-label="${esc(i.titel)} merken">${on?ico.heartFill:ico.heart}</button></div>`;
}
function wishText(){
  const lines=[];
  ZUK.forEach(z=>{if(store.herz["z-"+z.id]){const w=(z.wann||[]).find(x=>x.id===store.wann[z.id]);lines.push(`• ${z.titel}${w?` (am liebsten: ${w.t})`:""}`);}});
  R.ideen.forEach(i=>{if(store.herz[i.id])lines.push("• "+i.titel);});
  Object.keys(CONT).forEach(c=>{if(store.herz["k-"+c])lines.push("• Irgendwann: "+CONT[c]);});
  return lines;
}
function shareBox(){
  const lines=wishText();
  return `<div class="share"><h4>Deine Wunschliste</h4>${lines.length?`<p>${lines.map(esc).join("<br>")}</p><a class="btn primary" href="${waSync("Hallo Honey, das sind meine Reisewünsche aus der Möwe-App:\n"+lines.join("\n"))}" target="_blank" rel="noopener">${ico.send}An Alex schicken</a>`:`<p class="note">Noch leer. Tippe auf ein Herz, dann kannst du mir deine Wünsche schicken.</p>`}</div>`;
}
function allTips(){
  const list=[...(TRIP?TRIP.tips:[])];
  ZUK.forEach(z=>(z.tipps||[]).forEach(t=>list.push(t)));
  return list;
}
function renderTips(el){
  const list=allTips(); const cities=[...new Set(list.map(t=>t.city))];
  if(!cities.includes(store.city)) store.city=cities[0];
  const cats=["Alle",...new Set(list.filter(t=>t.city===store.city).map(t=>t.cat))];
  if(!cats.includes(store.cat)) store.cat="Alle";
  const shown=list.filter(t=>t.city===store.city&&(store.cat==="Alle"||t.cat===store.cat));
  el.innerHTML=`<p class="sub" style="margin-top:6px">Unsere Lieblingsorte in Gent und Brügge, fürs nächste Mal: Kunst, Essen, Süßes, Bars und Läden. Jeder Ort mit Route ab deinem Standort.</p>
    <div class="filters">${cities.map(c=>`<button class="fchip" type="button" aria-pressed="${store.city===c}" data-city="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <div class="filters scroller">${cats.map(c=>`<button class="fchip small" type="button" aria-pressed="${store.cat===c}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <div class="tips">${shown.map(t=>`<div class="tipc"><div class="top"><h4>${esc(t.name)}</h4><span class="cat">${esc(t.cat)}</span></div><p>${esc(t.text)}</p>
      <div class="row"><a class="btn small primary" href="${mapsDir(t.q,"walking")}" target="_blank" rel="noopener">${ico.nav}Route</a><a class="btn small" href="${mapsSearch(t.q)}" target="_blank" rel="noopener">${ico.pin}Karte</a>${t.url?`<a class="btn small" href="${esc(t.url)}" target="_blank" rel="noopener">${ico.link}Website</a>`:""}</div></div>`).join("")}</div>`;
}

/* ---------- Reise-Detail ---------- */
let curTrip=null, tripSeg="erinnerungen", progDay=null;
function openTrip(id,{chap=null}={}){
  curTrip=[...R.erlebt,...R.ausfluege].find(t=>t.id===id); if(!curTrip) return;
  tripSeg="erinnerungen"; show("reise",{keepScroll:false});
  if(chap){const el=$("#chap-"+chap); if(el) el.scrollIntoView({block:"start"});}
}
function renderTrip(){
  const t=curTrip; if(!t) return show("reisen");
  $("#heroH").innerHTML=esc(t.titel); $("#heroSub").textContent=`${t.orte} · ${t.zeit}`; $("#heroSub").hidden=false;
  const segs=[["erinnerungen","Erinnerungen"]];
  if(t.programm&&TRIP) segs.push(["programm","Programm"],["wissen","Wissen"],["hoeren","Hören"]);
  $("#reiseBody").innerHTML=`<button class="backbtn" type="button" data-go="reisen">${ico.back}Alle Reisen</button>
    ${t.text?`<p class="lead">${esc(t.text)}</p>`:""}
    ${segs.length>1?segHTML("tseg",segs,tripSeg):""}<div id="tripSegBody"></div>`;
  renderTripSeg();
}
function renderTripSeg(){
  const t=curTrip, el=$("#tripSegBody");
  if(tripSeg==="erinnerungen"){
    el.innerHTML=t.kapitel.map((id,i)=>{const c=jById[id]; if(!c) return ""; return `<article class="jchap" id="chap-${id}"><div class="jd">${esc(c.date)} · ${esc(c.place)}</div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p>${stripHTML(c,(i+1)*100)}</article>`;}).join("");
  } else if(tripSeg==="programm"){
    if(!progDay) progDay=TRIP.days[0].id;
    const d=TRIP.days.find(x=>x.id===progDay);
    el.innerHTML=`<div class="days" role="tablist">${TRIP.days.map(x=>`<button class="day" role="tab" type="button" aria-selected="${x.id===progDay}" data-pday="${x.id}"><b>${esc(x.short)}</b><span>${esc(x.city)}</span></button>`).join("")}</div>
      <div class="dayhead"><h2>${esc(d.label)}</h2><p class="sub">${esc(d.motto)}</p></div>
      <ol class="tl">${TRIP.items.filter(i=>i.day===d.id).map(progItem).join("")}</ol>
      <p class="note" style="margin-top:12px">So war der Plan. Was wir wirklich erlebt haben, steht unter „Erinnerungen“.</p>`;
  } else if(tripSeg==="wissen"){
    el.innerHTML=TRIP.knowhow.map(g=>`<div class="kgroup"><h3>${esc(g.group)}</h3>${g.items.map(([h,x])=>`<div class="tipc"><h4>${esc(h)}</h4><p>${esc(x)}</p></div>`).join("")}</div>`).join("");
  } else {
    el.innerHTML=`<p class="sub" style="margin-top:6px">Die Podcasts von unterwegs. Gut auch zum Nachhören.</p><div class="tips" style="margin-top:10px">${TRIP.audio.map(a=>`<div class="tipc"><div class="top"><h4>${esc(a.name)}</h4></div><span class="cat">${esc(a.when)}</span><p>${esc(a.text)}</p><div class="row"><a class="btn small" href="${esc(a.url)}" target="_blank" rel="noopener">${ico.link}Öffnen</a></div></div>`).join("")}</div>`;
  }
  paintArts(el);
}
const stripeColor={kunst:"var(--ultramarine)",klassiker:"var(--canal)",food:"var(--gold)",shopping:"var(--rose)",bday:"var(--brick)",logistik:"var(--line)"};
function progItem(it){
  const stripe=stripeColor[(it.tags||["logistik"])[0]]||"var(--line)";
  return `<li class="item"><span class="stripe" style="background:${stripe}"></span><div class="t">${esc(it.start)}<small>${it.end&&it.end!==it.start?"bis "+esc(it.end):""}</small></div>
    <details class="c"><summary><h3><span class="title">${esc(it.title)}</span></h3><div class="place">${esc(it.place||"")}</div></summary>
    <div class="more"><p>${esc(it.text)}</p>${it.tip?`<div class="tip"><b>Tipp</b>${esc(it.tip)}</div>`:""}
    ${it.q?`<div class="actions"><a class="btn small" href="${mapsSearch(it.q)}" target="_blank" rel="noopener">${ico.pin}Karte</a></div>`:""}
    ${it.alts&&it.alts.length?`<div class="alts">${it.alts.map(a=>`<div class="alt"><h4>${esc(a.title)}</h4><p>${esc(a.text)}</p></div>`).join("")}</div>`:""}</div></details></li>`;
}

/* ---------- WIR ---------- */
function renderWir(){
  const segs=[["gutscheine","Gutscheine"],["montag","Montagsmöwe"],["saetze","Unsere Sätze"],["liste","Liste"],["advent","Advent"]];
  if(!segs.some(s=>s[0]===store.wirSeg)) store.wirSeg="gutscheine";
  $("#wirBody").innerHTML=segHTML("wseg",segs,store.wirSeg)+`<div id="wirSegBody"></div>`;
  segFokus("wseg");
  const el=$("#wirSegBody"), s=store.wirSeg;
  if(s==="gutscheine"){
    const open=W.gutscheine.filter(g=>!store.eingeloest[g.id]), done=W.gutscheine.filter(g=>store.eingeloest[g.id]);
    el.innerHTML=`<p class="sub" style="margin-top:6px">Aus dem Adventskalender. Einlösen heißt: Du schickst mir eine Nachricht, und ich halte mein Versprechen.</p>
      <div class="tickets">${open.map(ticket).join("")}</div>
      ${done.length?`<h2>Schon eingelöst</h2><div class="tickets">${done.map(ticket).join("")}</div>`:""}`;
  } else if(s==="montag"){
    const M=window.MONTAGE||[]; if(!M.length){el.innerHTML="";return;}
    const i=((store.montag??Math.floor(rng(+isoToday().replace(/-/g,""))()*M.length))%M.length+M.length)%M.length, m=M[i];
    const t=now(), dow=t.getDay(), bis=(8-dow)%7||7;
    el.innerHTML=`<p class="sub" style="margin-top:6px">Du hast montags frei, ich bin montags zu Hause. Hier ist eine Idee für den nächsten Montag${dow===1?" (heute!)":` in ${bis} Tag${bis>1?"en":""}`}.</p>
      <div class="today" style="margin-top:12px"><canvas data-art="${700+i}" aria-hidden="true"></canvas><div class="in"><div class="lbl">Montagsmöwe · Idee ${i+1} von ${M.length}</div><h3>${esc(m.t)}</h3><p>${esc(m.d)}</p>
      <div class="actions"><a class="btn primary" href="${waLink("Honey, Montagsmöwe: "+m.t+"? 🕊")}" target="_blank" rel="noopener">${ico.send}Das machen wir</a><button class="btn ghostlight" type="button" id="nextMontag">Andere Idee</button></div></div></div>
      <div class="tips" style="margin-top:6px">${M.map((x,k)=>`<div class="tipc" style="${k===i?"box-shadow:0 0 0 2px var(--salbei),var(--shadow)":""}"><h4>${esc(x.t)}</h4><p>${esc(x.d)}</p></div>`).join("")}</div>`;
  } else if(s==="saetze"){
    const S=window.SAETZE||[];
    el.innerHTML=`<p class="sub" style="margin-top:6px">Kleine Sätze aus unseren Nachrichten. Damit sie nicht im Chat verschwinden.</p>
      <div class="tips" style="margin-top:12px">${S.map(x=>`<figure class="tipc" style="margin:0"><blockquote style="margin:0;font:italic 500 19px/1.4 var(--f-display)">„${esc(x.t)}“</blockquote><figcaption>${esc(x.w)} · ${esc(x.d)}</figcaption></figure>`).join("")}</div>`;
  } else if(s==="liste"){
    const L=W.liste;
    el.innerHTML=`<h2>${esc(L.titel)}</h2><p class="sub">${esc(L.text)}</p>
      <ul class="bucket">${L.punkte.map(p=>`<li><label><input type="checkbox" data-liste="${p.id}" ${store.liste[p.id]?"checked":""}><span>${esc(p.text)}</span></label></li>`).join("")}</ul>
      <a class="btn" href="${waLink("Honey, das fehlt noch auf unserer Liste: ")}" target="_blank" rel="noopener">${ico.send}Etwas ergänzen</a>`;
  } else {
    const opened=Object.keys(store.opened).length;
    el.innerHTML=`${adventActive()?todayDoorCard():""}<h2>Möwes Adventskalender ${A.year}</h2>
      <p class="sub">${isoToday()>`${A.year}-12-24`?"Alle 25 Türchen sind offen und bleiben es. Zum Wiederlesen, so oft du magst.":`${opened} von ${A.doors.length} Türchen geöffnet. Jeden Morgen kommt eins dazu.`}</p>
      <div class="doors">${doorGridHTML()}</div>`;
  }
  paintArts(el);
}
function ticket(g){
  const done=store.eingeloest[g.id];
  return `<article class="ticket ${done?"done":""}" style="--tk:${farbe(g.farbe)}"><div class="tk-l"><span class="tk-n">Türchen ${g.tuer}</span><h4>${esc(g.titel)}</h4><p>${esc(g.text)}</p>
    ${done?`<span class="tk-done">Eingelöst am ${new Date(done).toLocaleDateString("de-DE",{day:"numeric",month:"long"})}</span>`:""}</div>
    <div class="tk-r">${done?`<button class="linkbtn" type="button" data-undo="${g.id}">Rückgängig</button>`:`<a class="btn small primary" href="${waLink("Honey, ich löse meinen Gutschein ein: „"+g.titel+"“ 🎟")}" target="_blank" rel="noopener" data-einloesen="${g.id}">Einlösen</a>`}
    <button class="linkbtn" type="button" data-door="${g.tuer}">Türchen</button></div></article>`;
}

/* ---------- BRIEF ---------- */
let giftSeed=null;
function renderBrief(){
  const list=W.briefe.filter(visible);
  if(!list.some(b=>b.id===store.brief)) store.brief=list[0]&&list[0].id;
  const b=list.find(x=>x.id===store.brief);
  let body="";
  if(b&&b.tuer!=null){const d=A.doors.find(x=>x.n===b.tuer);
    body=`<p class="ltext">${esc(d.text)}</p>${d.quote?`<blockquote class="dquote">${esc(d.quote)}</blockquote>`:""}<div class="sig">${esc(d.sig||"Dein Alexander")}</div>`;}
  else if(b){body=`<p>${esc(b.anrede)}</p>${b.absaetze.map(p=>`<p>${esc(p)}</p>`).join("")}<div class="sig">${esc(b.gruss).replace(/\n/g,"<br>")}</div>`;}
  $("#briefBody").innerHTML=`${list.length>1?`<div class="filters">${list.map(x=>`<button class="fchip" type="button" aria-pressed="${x.id===store.brief}" data-brief="${x.id}">${esc(x.titel)}</button>`).join("")}</div>`:""}
    ${b?`<article class="letter"><div class="ldate">${fmtDay(b.datum)}</div>${body}</article>`:""}
    <h2>Dein Bild für heute</h2>
    <div class="artbox"><canvas id="giftArt" aria-label="Abstrakte Komposition, jeden Tag neu"></canvas></div>
    <div class="artcap" id="artCap"></div>
    <div class="actions" style="margin-top:10px"><button class="btn small" id="newArt" type="button">Neu komponieren</button></div>`;
  paintGift();
}
function paintGift(){
  const c=$("#giftArt"); if(!c||!c.offsetParent) return;
  if(giftSeed==null) giftSeed=+isoToday().replace(/-/g,"")+7;
  compose(c,giftSeed,{sky:false,skyline:false});
  const titles=["Komposition in Majorelle","Salbei am Morgen","Möwe, Nr. "+(giftSeed%97),"Blaue Stunde","Studie nach Yves Klein, leise","Stille Wasser"];
  $("#artCap").textContent="„"+titles[giftSeed%titles.length]+"“ · für dich generiert am "+now().toLocaleDateString("de-DE",{day:"numeric",month:"long",timeZone:TZ});
}

/* ---------- Navigation ---------- */
const OLD={advent:"heute",journey:"reisen",plan:"reisen",tips:"reisen",know:"reisen",now:"heute",you:"brief"};
function show(v,{keepScroll=false}={}){
  v=OLD[v]||v; if(v==="reise"&&!curTrip) v="reisen";
  store.view=v==="reise"?"reisen":v; save();
  $$(".view").forEach(s=>s.hidden=s.id!=="v-"+v);
  const tab=v==="reise"?"reisen":v;
  $$("nav.tabs button").forEach(b=>{if(b.dataset.view===tab)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  setHero(v);
  if(v==="heute")renderHeute(); if(v==="reisen")renderReisen(); if(v==="wir")renderWir(); if(v==="brief")renderBrief(); if(v==="reise")renderTrip();
  if(!keepScroll) window.scrollTo({top:0});
}

document.addEventListener("click",ev=>{
  const mod=ev.target.closest("[data-modus]");
  if(mod){store.karteModus=mod.dataset.modus; save(); const card=$(".mapcard"); card.classList.toggle("editing",store.karteModus!=="sehen"); card.classList.toggle("will",store.karteModus==="will");
    $$("[data-modus]").forEach(b=>b.setAttribute("aria-pressed",b===mod)); $("#mapSub").textContent=MODUS[store.karteModus]; $("#wmBubble")&&($("#wmBubble").hidden=true); renderPlaceList(); return;}
  if(ev.target.closest("[data-llopen]")){oeffneLaenderliste(); return;}
  if(ev.target.closest("[data-llfertig]")){closeSheet(); return;}
  const llk=ev.target.closest("[data-llkont]"); if(llk){llKont=llk.dataset.llkont; $$("#llKont .fchip").forEach(b=>b.setAttribute("aria-pressed",b===llk)); llFilter(); return;}
  const llw=ev.target.closest("[data-llwar],[data-llwill]");
  if(llw){const war=!!llw.dataset.llwar, iso=war?llw.dataset.llwar:llw.dataset.llwill, key=war?"meine":"wunsch"; store[key]=store[key]||{};
    if(store[key][iso]) delete store[key][iso]; else store[key][iso]=true; save(); llGeaendert=true;
    const an=!!store[key][iso]; llw.setAttribute("aria-pressed",an); if(!war) llw.innerHTML=an?ico.heartFill:ico.heart;
    if(navigator.vibrate) navigator.vibrate(8); llZaehler(); return;}
  const vt=ev.target.closest("[data-vote]");
  if(vt){const [id,k]=vt.dataset.vote.split(":"); store.vote[id]=store.vote[id]===k?undefined:k; if(!store.vote[id]) delete store.vote[id]; save();
    const y=window.scrollY; renderReiseSeg(); window.scrollTo({top:y}); if(store.vote[id]) toast(k==="herz"?"Unbedingt. Notiert!":k==="ja"?"Ja, gern. Notiert!":"Okay, eher nicht."); return;}
  const pk=ev.target.closest("[data-pkat]"); if(pk){store.planKat=pk.dataset.pkat; save(); renderReiseSeg(); return;}
  const pl=ev.target.closest("[data-plan]"); if(pl){store.reiseSeg="plaene"; store.planKat="alle"; save(); show("reisen"); const el=$("#p-"+pl.dataset.plan); el&&el.scrollIntoView({block:"start"}); return;}
  if(ev.target.closest("#mapEdit")){
    store.karteEdit=!store.karteEdit; save();
    const card=$(".mapcard"); card.classList.toggle("editing",store.karteEdit);
    const b=$("#mapEdit"); b.textContent=store.karteEdit?"Fertig":"Meine Länder eintragen"; b.setAttribute("aria-pressed",store.karteEdit);
    $("#mapSub").textContent=store.karteEdit?"Tippe auf jedes Land, in dem du schon warst. Für kleine Länder erst einen Kontinent wählen.":"Tippe auf einen Kontinent oder eine Nadel.";
    $("#wmBubble")&&($("#wmBubble").hidden=true); renderPlaceList(); return;
  }
  const door=ev.target.closest("[data-door]"); if(door){ev.preventDefault(); openDoor(+door.dataset.door); return;}
  const ein=ev.target.closest("[data-einloesen]");
  if(ein){store.eingeloest[ein.dataset.einloesen]=new Date().toISOString(); save(); setTimeout(()=>{renderWir();toast("Eingelöst. Ich freu mich!");},300); return;}
  const b=ev.target.closest("button"); if(!b) return;
  const d=b.dataset;
  if(d.view){show(d.view);return;}
  if(d.go){if(d.seg){if(d.go==="wir")store.wirSeg=d.seg; if(d.go==="reisen")store.reiseSeg=d.seg; save();} closeSheet(); show(d.go); return;}
  if(d.reise){openTrip(d.reise);return;}
  if(d.chap){const t=[...R.erlebt,...R.ausfluege].find(x=>x.kapitel.includes(d.chap)); if(t) openTrip(t.id,{chap:d.chap}); return;}
  if(d.zukunft){store.reiseSeg="naechstes"; show("reisen"); const el=$("#z-"+d.zukunft); if(el) el.scrollIntoView({block:"start"}); return;}
  if(d.rseg){store.reiseSeg=d.rseg; save(); $$("#rseg button").forEach(x=>x.setAttribute("aria-selected",x===b)); renderReiseSeg(); return;}
  if(d.wseg){store.wirSeg=d.wseg; save(); renderWir(); return;}
  if(d.tseg){tripSeg=d.tseg; $$("#tseg button").forEach(x=>x.setAttribute("aria-selected",x===b)); renderTripSeg(); return;}
  if(d.pday){progDay=d.pday; renderTripSeg(); return;}
  if(d.zoom){zoomTo(d.zoom); return;}
  if(d.city){store.city=d.city; save(); renderReiseSeg(); return;}
  if(d.cat){store.cat=d.cat; save(); renderReiseSeg(); return;}
  if(d.brief){store.brief=d.brief; save(); renderBrief(); return;}
  if(d.herz){store.herz[d.herz]=!store.herz[d.herz]; save(); toast(store.herz[d.herz]?"Gemerkt":"Nicht mehr gemerkt");
    if(d.herz.startsWith("k-")) renderPlaceList(); else {const y=window.scrollY; renderReiseSeg(); window.scrollTo({top:y});} return;}
  if(d.wann){const [z,w]=d.wann.split(":"); store.wann[z]=store.wann[z]===w?null:w; save(); const y=window.scrollY; renderReiseSeg(); window.scrollTo({top:y}); return;}
  if(d.undo){delete store.eingeloest[d.undo]; save(); renderWir(); return;}
  if(b.id==="nextMontag"){const M=window.MONTAGE||[]; const cur=store.montag??0; store.montag=(cur+1+Math.floor(Math.random()*(M.length-1)))%M.length; save(); renderWir(); return;}
  if(b.id==="nextMoment"){store.moment=(store.moment||0)+1; save(); renderHeute(); return;}
  if(b.id==="newArt"){giftSeed=(giftSeed||1)+Math.floor(Math.random()*1000)+1; paintGift(); return;}
});
document.addEventListener("input",ev=>{if(ev.target.id==="llSuche") llFilter();});
document.addEventListener("change",ev=>{const c=ev.target.closest("[data-liste]"); if(!c) return; store.liste[c.dataset.liste]=c.checked; save(); if(c.checked) toast("Abgehakt. Weiter so!");});
document.addEventListener("keydown",ev=>{
  if(ev.key==="Escape"&&!$("#sheet").hidden) closeSheet();
  if((ev.key==="Enter"||ev.key===" ")&&ev.target.closest&&ev.target.closest("[data-pin]")){ev.preventDefault(); showBubble(PINS[+ev.target.closest("[data-pin]").dataset.pin]);}
});
$("#sheetClose").addEventListener("click",closeSheet);
$("#sheet").addEventListener("click",e=>{if(e.target.id==="sheet")closeSheet();});

/* ---------- iPhone: Hinweis zum Home-Bildschirm (nur in Safari, einmal wegklickbar) ---------- */
function installHinweis(){
  const ios=/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  if(!ios||window.moeweStandalone) return;
  try{if(localStorage.getItem("moewe-install-x")) return;}catch(e){}
  const share='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  const el=document.createElement("div"); el.className="install"; el.setAttribute("role","dialog"); el.setAttribute("aria-label","Möwe auf den Home-Bildschirm");
  el.innerHTML=`<button class="x" type="button" aria-label="Schließen">×</button><h4>Deine Möwe als App</h4><p>So hast du sie immer mit einem Tipp auf dem Home-Bildschirm:</p>
    <ol><li>Tippe in Safari auf ${share} Teilen (bei neuem Safari erst auf „…“).</li><li>Wähle „Zum Home-Bildschirm“.</li><li>Tippe auf „Hinzufügen“. Fertig, der Schlüssel reist mit.</li></ol>`;
  el.querySelector(".x").onclick=()=>{try{localStorage.setItem("moewe-install-x","1");}catch(e){} el.remove();};
  document.body.appendChild(el);
}

/* ---------- Start ---------- */
syncImport();
paintHero();
show("heute");
LIVE.jetzt();
setTimeout(installHinweis,1800);
let rz; window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{paintHero(); if(mapEl&&mapEl.isConnected)drawPins(); if(store.view==="brief")paintGift();},150);});
document.addEventListener("visibilitychange",()=>{if(!document.hidden) setHero(store.view==="reise"?"reise":store.view||"heute");});
setInterval(()=>{if(!document.hidden&&store.view==="heute") setHero("heute");},5*60*1000); // Gruß wechselt mit der Tageszeit, auch wenn die App offen bleibt
})();
