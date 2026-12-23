# Möwe-Sync (Cloudflare Worker)

Gemeinsamer Stand für die Möwe-App (Markierungen, Herzen, Bewertungen) zwischen zwei iPhones.
Ende-zu-Ende verschlüsselt: Die App verschlüsselt mit AES-GCM, bevor sie sendet. Der Worker speichert nur eine
zufällige 256-Bit-ID und unlesbare Bytes (max. 64 KB) in Workers KV. Kein Login, keine Personendaten.

## Einmalig veröffentlichen

```bash
cd tools/moewe-sync
npx wrangler kv namespace create MOEWE   # ausgegebene id in wrangler.toml bei KV_NAMESPACE_ID eintragen
npx wrangler deploy                      # gibt die URL aus: https://moewe-sync.<subdomain>.workers.dev
```

Die URL kommt danach in `daten/sync.js` (privates Repo, Feld `url`), dann neu verschlüsseln und veröffentlichen.

## Prüfen

```bash
curl -i -X OPTIONS -H "Origin: https://larkminds.com" https://moewe-sync.<subdomain>.workers.dev/v1/$(printf '0%.0s' {1..64})
# erwartet: 204 und Access-Control-Allow-Origin: https://larkminds.com
curl -i https://moewe-sync.<subdomain>.workers.dev/v1/$(printf '0%.0s' {1..64})
# erwartet: 404
```

Kosten: im kostenlosen Workers-Plan (100.000 Anfragen/Tag, KV 100.000 Lesezugriffe/Tag); die App fragt alle 30 s, nur wenn sie offen ist.
