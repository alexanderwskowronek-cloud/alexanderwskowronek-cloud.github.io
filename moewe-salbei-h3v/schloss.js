/* Möwe-Schloss: Die Inhalte liegen nur verschlüsselt auf dem Server. Sarah gibt ihren Schlüssel
   einmal ein (oder öffnet einmal den Link von ihrer Karte), danach bleibt er auf dem Gerät gespeichert
   (IndexedDB, nicht auslesbar) und die App öffnet sich direkt. Gegenstück: tools/moewe-schloss. */
(function(){
"use strict";
const DB="moewe-schloss", ST="k";
const $=s=>document.querySelector(s);
const norm=s=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/ß/g,"ss").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const fromB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

/* ---------- Schlüsselablage ---------- */
function idb(){return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(ST);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function idbDo(mode,fn){const db=await idb();return new Promise((ok,no)=>{const t=db.transaction(ST,mode);const r=fn(t.objectStore(ST));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error);});}
async function ladeKey(salz){
  try{const v=await idbDo("readonly",s=>s.get("key")); if(v&&v.salz===salz&&v.key) return v.key;}catch(e){}
  try{const v=JSON.parse(localStorage.getItem("moewe-schloss")||"null");
    if(v&&v.salz===salz) return crypto.subtle.importKey("raw",fromB64(v.raw),"AES-GCM",false,["decrypt"]);}catch(e){}
  return null;
}
async function merkeKey(salz,key,rawB64){
  try{await idbDo("readwrite",s=>s.put({salz,key},"key")); return;}catch(e){}
  try{localStorage.setItem("moewe-schloss",JSON.stringify({salz,raw:rawB64}));}catch(e){} // Notlösung ohne IndexedDB
}
async function vergiss(){try{await idbDo("readwrite",s=>s.delete("key"));}catch(e){} try{localStorage.removeItem("moewe-schloss");}catch(e){}}

async function ableiten(phrase,cfg){ // ein PBKDF2-Lauf; Schlüssel nicht auslesbar, Rohbytes nur für die Notablage
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(norm(phrase)),"PBKDF2",false,["deriveBits"]);
  const raw=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:fromB64(cfg.salz),iterations:cfg.iter},base,256));
  const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
  return {key,raw:btoa(String.fromCharCode(...raw))};
}
async function mitPhrase(phrase,cfg){const {key,raw}=await ableiten(phrase,cfg); await oeffne(key,cfg); await merkeKey(cfg.salz,key,raw); fuerHomeBildschirm(phrase);}
async function entschluessle(key,buf){
  const u=new Uint8Array(buf);
  return crypto.subtle.decrypt({name:"AES-GCM",iv:u.subarray(0,12)},key,u.subarray(12));
}
async function hole(url){const r=await fetch(url); if(!r.ok) throw new Error("netz:"+r.status); return r.arrayBuffer();}
function ladeSkript(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("skript:"+src));document.body.appendChild(s);});}

/* ---------- Medien: entschlüsselt auf Abruf, als Blob-URL ---------- */
let KEY=null; const cache=new Map();
window.moeweMedium=function(path){
  const m=(window.MEDIEN||{})[path];
  if(!m||!KEY) return Promise.resolve(path);
  if(!cache.has(path)) cache.set(path,hole("m/"+m.f+".bin").then(b=>entschluessle(KEY,b)).then(pt=>URL.createObjectURL(new Blob([pt],{type:m.t}))).catch(e=>{cache.delete(path);throw e;}));
  return cache.get(path);
};

/* ---------- iPhone: Home-Bildschirm-App hat eigenen Speicher ----------
   In Safari aufgeschlossen → der Schlüssel wandert in die Start-Adresse der App (Manifest + Adresse),
   damit die App vom Home-Bildschirm sich beim ersten Start selbst aufschließt. */
const STANDALONE=navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
function fuerHomeBildschirm(phrase){
  if(STANDALONE||!phrase) return;
  let vs=false; try{vs=localStorage.getItem("moewe-vorschau")==="1";}catch(e){}
  const base=new URL("./",location.href).href, start=base+"#schluessel="+encodeURIComponent(norm(phrase))+(vs?"&vorschau":"");
  try{history.replaceState(null,"",start);}catch(e){}
  fetch("manifest.webmanifest").then(r=>r.json()).then(m=>{
    m.start_url=start; m.scope=base; m.id=base+"?app=moewe-2027";
    m.icons=(m.icons||[]).map(i=>({...i,src:new URL(i.src,base).href}));
    const l=document.querySelector('link[rel="manifest"]'); if(l) l.href="data:application/manifest+json,"+encodeURIComponent(JSON.stringify(m));
  }).catch(()=>{});
}
window.moeweStandalone=STANDALONE;

/* ---------- Öffnen ---------- */
async function oeffne(key,cfg){
  const pt=await entschluessle(key,await hole(cfg.daten)); // falscher Schlüssel → Fehler (GCM prüft)
  KEY=key;
  const url=URL.createObjectURL(new Blob([pt],{type:"text/javascript"}));
  await ladeSkript(url); URL.revokeObjectURL(url);
  await ladeSkript("app.js?v=11");
  const l=$("#schloss"); if(l){l.classList.add("auf"); setTimeout(()=>l.remove(),450);}
}

function zeigeSchloss(cfg,meldung){
  const l=$("#schloss"), f=$("#schlossForm"), i=$("#schlossIn"), m=$("#schlossMsg"), b=$("#schlossBtn");
  l.classList.add("frage"); if(meldung) m.textContent=meldung;
  if(STANDALONE&&!meldung){const t=l.querySelector(".frageteil p"); if(t) t.textContent="Willkommen auf deinem Home-Bildschirm! Gib hier einmal deinen Schlüssel ein, danach öffnet sich die Möwe sofort.";}
  const pb=$("#schlossPaste");
  if(pb&&navigator.clipboard&&navigator.clipboard.readText){pb.hidden=false; pb.onclick=async()=>{try{const t=(await navigator.clipboard.readText()||"").trim(); const mm=t.match(/schluessel=([^&\s]+)/); i.value=mm?decodeURIComponent(mm[1]):t; i.focus();}catch(e){m.textContent="Einfügen ging nicht. Tippe lange ins Feld und wähle „Einsetzen“.";}};}
  setTimeout(()=>i.focus(),300);
  f.onsubmit=async ev=>{
    ev.preventDefault();
    const phrase=i.value; if(norm(phrase).length<8){m.textContent="Der Schlüssel steht auf deiner Karte: vier Wörter und eine Zahl."; return;}
    b.disabled=true; i.disabled=true; l.classList.add("laedt"); m.textContent="Einen Moment, die Möwe schließt auf …";
    try{
      await mitPhrase(phrase,cfg);
    }catch(e){
      b.disabled=false; i.disabled=false; l.classList.remove("laedt");
      m.textContent=/netz/.test(e.message)?"Gerade keine Verbindung. Versuch es gleich noch mal.":"Das passt noch nicht. Schau noch mal auf deine Karte.";
      i.select();
    }
  };
}

(async function start(){
  const l=$("#schloss");
  if(!window.crypto||!crypto.subtle||!window.fetch){l.classList.add("frage"); $("#schlossMsg").textContent="Dieser Browser ist zu alt für die Möwe. Öffne sie bitte in Safari."; $("#schlossForm").hidden=true; return;}
  /* Öffnet am 24. Dezember 2026. Vorschau für Alexander: Link mit #vorschau (bleibt auf dem Gerät gemerkt). */
  const heute=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin"}).format(new Date());
  if(/vorschau/.test(location.hash)) try{localStorage.setItem("moewe-vorschau","1");}catch(e){}
  let vorschau=false; try{vorschau=localStorage.getItem("moewe-vorschau")==="1";}catch(e){}
  if(heute<"2026-12-24"&&!vorschau){l.classList.add("frage"); $("#schlossMsg").textContent="Deine neue Möwe fliegt am 24. Dezember los. Bis dann!"; $("#schlossForm").hidden=true; l.querySelector(".frageteil p").hidden=true; return;}
  let cfg;
  try{cfg=await (await fetch("schloss.json",{cache:"no-cache"})).json();}
  catch(e){l.classList.add("frage"); $("#schlossMsg").textContent="Gerade keine Verbindung. Versuch es gleich noch mal."; $("#schlossForm").hidden=true; return;}
  // Link von der Karte: …/#schluessel=wort-wort-wort-wort-1234 (der Teil nach # geht nie an den Server)
  const hm=location.hash.match(/schluessel=([^&]+)/);
  if(hm){
    const phrase=decodeURIComponent(hm[1]);
    const rest=location.hash.slice(1).split("&").filter(p=>p&&!p.startsWith("schluessel=")).join("&");
    history.replaceState(null,"",location.pathname+location.search+(rest?"#"+rest:"")); // fuerHomeBildschirm() setzt sie in Safari wieder
    try{await mitPhrase(phrase,cfg); return;}catch(e){return zeigeSchloss(cfg,"Der Link hat nicht gepasst. Gib den Schlüssel von deiner Karte ein.");}
  }
  const key=await ladeKey(cfg.salz);
  if(key){
    try{await oeffne(key,cfg); return;}
    catch(e){
      if(/netz/.test(e.message)) return zeigeSchloss(cfg,"Gerade keine Verbindung. Versuch es gleich noch mal.");
      await vergiss(); return zeigeSchloss(cfg,"Die Möwe hat ein neues Schloss. Gib bitte einmal deinen neuen Schlüssel ein.");
    }
  }
  zeigeSchloss(cfg);
})();
})();
