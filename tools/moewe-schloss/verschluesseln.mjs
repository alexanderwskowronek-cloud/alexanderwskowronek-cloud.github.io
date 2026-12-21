#!/usr/bin/env node
/* Möwe-Schloss: verschlüsselt die privaten Inhalte der Möwe-App für die öffentliche Seite.

   Aufruf:
     node tools/moewe-schloss/verschluesseln.mjs --quelle ../moewe-privat --ziel moewe-k7q-advent --ziel moewe-weihnacht-x4p [--mit-zukunft]

   Quelle (privat, nie ins öffentliche Repository):
     daten/*.js        Inhalte als window.XYZ = {...}; zukunft*.js nur mit --mit-zukunft
     img/*             Fotos und Videos, die in den Daten mit "img/..." vorkommen
     schluessel.txt    der Schlüssel (oder Umgebungsvariable MOEWE_SCHLUESSEL)
     schloss.json      Salz und Iterationen; wird beim ersten Lauf angelegt und darf sich danach
                       nicht ändern, sonst muss Sarah den Schlüssel neu eingeben.

   Ziel (öffentlich): schloss.json, d-<id>.enc (alle Daten), m/<id>.bin (je Medium).
   Verfahren: PBKDF2-SHA256 → AES-GCM-256, je Datei zufälliger 12-Byte-IV vorangestellt.
   Dateinamen sind inhaltsadressiert (HMAC), unveränderte Medien werden nicht neu geschrieben. */
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync} from "node:fs";
import {join, extname, resolve} from "node:path";
import {webcrypto as crypto} from "node:crypto";

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const all = (n) => args.flatMap((a, i) => a === n ? [args[i + 1]] : []);
const quelle = opt("--quelle"), ziele = all("--ziel"), mitZukunft = args.includes("--mit-zukunft");
if (!quelle || !ziele.length) { console.error("Aufruf: --quelle <privat> --ziel <app-ordner> [--ziel ...] [--mit-zukunft]"); process.exit(2); }

const ITER = 600000;
const MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4"};
const enc = new TextEncoder();
const b64 = (u8) => Buffer.from(u8).toString("base64");
const hex = (buf) => Buffer.from(buf).toString("hex");

// Muss exakt zu norm() in schloss.js passen.
export const norm = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const phrase = norm(process.env.MOEWE_SCHLUESSEL || readFileSync(join(quelle, "schluessel.txt"), "utf8"));
if (phrase.length < 16) { console.error("Schlüssel fehlt oder ist zu kurz."); process.exit(2); }

const cfgPath = join(quelle, "schloss.json");
let cfg;
if (existsSync(cfgPath)) cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
else {
  cfg = {v: 1, salz: b64(crypto.getRandomValues(new Uint8Array(16))), iter: ITER};
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");
  console.log("Neues Salz angelegt:", cfgPath);
}

const base = await crypto.subtle.importKey("raw", enc.encode(phrase), "PBKDF2", false, ["deriveBits"]);
const raw = new Uint8Array(await crypto.subtle.deriveBits(
  {name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(cfg.salz, "base64"), iterations: cfg.iter}, base, 256));
const aes = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
const macRaw = await crypto.subtle.sign("HMAC",
  await crypto.subtle.importKey("raw", raw, {name: "HMAC", hash: "SHA-256"}, false, ["sign"]), enc.encode("moewe-namen"));
const mac = await crypto.subtle.importKey("raw", macRaw, {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
const idOf = async (bytes) => hex(await crypto.subtle.sign("HMAC", mac, bytes)).slice(0, 24);
const seal = async (bytes) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv}, aes, bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
};

// Daten zusammenstellen
const datenDir = join(quelle, "daten");
const files = readdirSync(datenDir).filter((f) => f.endsWith(".js")).sort();
const teile = [];
for (const f of files) {
  if (/^zukunft/.test(f) && !mitZukunft) continue;
  teile.push(`/* ${f} */\n` + readFileSync(join(datenDir, f), "utf8"));
}
if (!mitZukunft) teile.push("window.ZUKUNFT=[];");
let text = teile.join("\n");

// Medien
const refs = [...new Set(text.match(/img\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|mp4)/gi) || [])].sort();
const medien = {}, fehlend = [];
const blobs = [];
for (const r of refs) {
  const p = join(quelle, r);
  if (!existsSync(p)) { fehlend.push(r); continue; }
  const bytes = readFileSync(p);
  const id = await idOf(bytes);
  medien[r] = {f: id, t: MIME[extname(r).toLowerCase()] || "application/octet-stream"};
  blobs.push({id, bytes});
}
text += "\nwindow.MEDIEN=" + JSON.stringify(medien) + ";\n";
const textBytes = enc.encode(text);
const datenName = `d-${await idOf(textBytes)}.enc`;

for (const ziel of ziele) {
  const z = resolve(ziel), mdir = join(z, "m");
  mkdirSync(mdir, {recursive: true});
  let neu = 0;
  for (const {id, bytes} of blobs) {
    const p = join(mdir, id + ".bin");
    if (!existsSync(p)) { writeFileSync(p, await seal(bytes)); neu++; }
  }
  const keep = new Set(blobs.map((b) => b.id + ".bin"));
  let weg = 0;
  for (const f of readdirSync(mdir)) if (!keep.has(f)) { rmSync(join(mdir, f)); weg++; }
  for (const f of readdirSync(z)) if (/^d-[0-9a-f]+\.enc$/.test(f) && f !== datenName) rmSync(join(z, f));
  if (!existsSync(join(z, datenName))) writeFileSync(join(z, datenName), await seal(textBytes));
  writeFileSync(join(z, "schloss.json"), JSON.stringify({v: cfg.v, salz: cfg.salz, iter: cfg.iter, daten: datenName}) + "\n");
  console.log(`${ziel}: ${datenName}, Medien ${blobs.length} (neu ${neu}, entfernt ${weg})`);
}
console.log("Zukunft:", mitZukunft ? "enthalten" : "leer");
if (fehlend.length) console.warn("Nicht gefunden:", fehlend.join(", "));
