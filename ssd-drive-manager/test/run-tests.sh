#!/bin/bash
# End-to-End-Tests mit simulierten Laufwerken (läuft auf macOS und Linux).
set -uo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
DM="$HERE/drive-manager.sh"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  ✓ $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  ✗ $1"; }
check(){ if eval "$2"; then ok "$1"; else bad "$1"; fi; }

W="$T/vol/Alex Scandi SSD"; B="$T/vol/My Passport"; H="$T/home"
mkdir -p "$W" "$B" "$H/.claude/projects/demo"
cat >"$T/config.sh" <<EOF
WORK_VOL="$W"; BULK_VOL="$B"; WORK_VOL_GLOB="/nonexistent"; BULK_VOL_GLOB="/nonexistent"
LOG_FILE="$T/dm.log"; MIN_BACKUP_INTERVAL_H=0; KEEP_ON_WORK="Notizen"
EOF
export DM_CONFIG="$T/config.sh" HOME="$H" TMPDIR="$T"
echo '{"x":1}' >"$H/.claude/settings.json"; echo token >"$H/.claude/.credentials.json"

# Fixtures auf der SSD
mkdir -p "$W/MeineApp/.git" "$W/MeineApp/node_modules/lib" "$W/Dev Sammlung/flutter_app" \
         "$W/Fotos 2024" "$W/Notizen" "$W/.Spotlight-V100"
echo src >"$W/MeineApp/index.ts"; echo dep >"$W/MeineApp/node_modules/lib/a.js"
echo "name: x" >"$W/Dev Sammlung/flutter_app/pubspec.yaml"
head -c 200000 /dev/urandom >"$W/Fotos 2024/bild.jpg"; cp "$W/Fotos 2024/bild.jpg" "$T/bild.orig"
echo film >"$W/urlaub.mov"; echo n >"$W/Notizen/a.txt"

echo "plan (Trockenlauf)"
out="$(bash "$DM" plan 2>&1)"
check "MeineApp als Projekt erkannt"      'echo "$out" | grep -q "→ Projekt.*MeineApp"'
check "verschachteltes Projekt erkannt"   'echo "$out" | grep -q "→ Projekt.*Dev Sammlung"'
check "Fotos werden ausgelagert"          'echo "$out" | grep -q "→ Auslag.*Fotos 2024"'
check "Einzeldatei wird ausgelagert"      'echo "$out" | grep -q "→ Auslag.*urlaub.mov"'
check "KEEP_ON_WORK respektiert"          '! echo "$out" | grep -q "Notizen  →"'
check "Systemordner ignoriert"            '! echo "$out" | grep -q Spotlight'
check "plan verändert nichts"             '[ -d "$W/Fotos 2024" ] && [ -d "$W/MeineApp" ]'

echo "apply"
bash "$DM" apply --yes >/dev/null 2>&1; rc=$?
check "apply erfolgreich (rc=0)"          '[ $rc -eq 0 ]'
check "Projekt nach Projects verschoben"  '[ -f "$W/Projects/MeineApp/index.ts" ] && [ ! -e "$W/MeineApp" ]'
check "Ordner mit Leerzeichen verschoben" '[ -f "$W/Projects/Dev Sammlung/flutter_app/pubspec.yaml" ]'
check "Fotos auf MyPassport, inhaltsgleich" 'cmp -s "$B/Ausgelagert-von-Alex-Scandi/Fotos 2024/bild.jpg" "$T/bild.orig" && [ ! -e "$W/Fotos 2024" ]'
check "Datei auf MyPassport"              '[ -f "$B/Ausgelagert-von-Alex-Scandi/urlaub.mov" ] && [ ! -e "$W/urlaub.mov" ]'
check "Notizen blieben"                   '[ -f "$W/Notizen/a.txt" ]'
out2="$(bash "$DM" plan 2>&1)"
check "zweiter plan ist leer"             'echo "$out2" | grep -q "nichts zu tun"'

echo "Kollision"
mkdir -p "$W/Fotos 2024"; echo neu >"$W/Fotos 2024/x.jpg"
bash "$DM" apply --yes >/dev/null 2>&1
check "keine Überschreibung bei Namenskonflikt" '[ -f "$B/Ausgelagert-von-Alex-Scandi/Fotos 2024/bild.jpg" ] && ls "$B/Ausgelagert-von-Alex-Scandi" | grep -q "Fotos 2024__"'

echo "backup"
bash "$DM" backup --force >/dev/null 2>&1; rc=$?
S1="$(ls -d "$W/Archive/snapshots/"20* | tail -1)"
check "backup erfolgreich"                '[ $rc -eq 0 ] && [ -f "$S1/Projects/MeineApp/index.ts" ]'
check "node_modules ausgeschlossen"       '[ ! -e "$S1/Projects/MeineApp/node_modules" ]'
check ".git gesichert"                    '[ -d "$S1/Projects/MeineApp/.git" ]'
check "~/.claude gesichert"               '[ -f "$S1/claude-home/settings.json" ]'
check "Credentials NICHT gesichert"       '[ ! -e "$S1/claude-home/.credentials.json" ]'
check "Spiegel auf MyPassport"            '[ -f "$B/Backups/Alex-Scandi/Projects/MeineApp/index.ts" ]'
sleep 1
bash "$DM" backup --force >/dev/null 2>&1
S2="$(ls -d "$W/Archive/snapshots/"20* | tail -1)"
check "inkrementell per Hardlink"         '[ "$S1" != "$S2" ] && [ "$(stat -c %i "$S1/Projects/MeineApp/index.ts" 2>/dev/null || stat -f %i "$S1/Projects/MeineApp/index.ts")" = "$(stat -c %i "$S2/Projects/MeineApp/index.ts" 2>/dev/null || stat -f %i "$S2/Projects/MeineApp/index.ts")" ]'
rm "$W/Projects/MeineApp/index.ts"; sleep 1
bash "$DM" backup --force >/dev/null 2>&1
check "Gelöschtes im Spiegel versioniert" 'find "$B/Backups/Alex-Scandi/_geaendert-oder-geloescht" -name index.ts | grep -q .'

echo "Rotation"
for d in 2026-01-0{1..9}; do mkdir -p "$W/Archive/snapshots/${d}_120000"; done
cat >>"$T/config.sh" <<EOF
SNAPSHOT_KEEP_DAILY=3; SNAPSHOT_KEEP_WEEKLY=1
EOF
bash "$DM" backup --force >/dev/null 2>&1
n="$(ls -d "$W/Archive/snapshots/"20* | wc -l | tr -d ' ')"
check "Rotation: 3 täglich + 1 wöchentlich = 4 (ist: $n)" '[ "$n" -eq 4 ]'

echo "Robustheit"
cat >>"$T/config.sh" <<EOF
BULK_VOL="$T/vol/fehlt"
EOF
bash "$DM" backup --force >/dev/null 2>&1; rc=$?
check "backup ohne MyPassport läuft weiter" '[ $rc -eq 0 ]'
mkdir -p "$W/Neu"; echo x >"$W/Neu/f"
bash "$DM" apply --yes >/dev/null 2>&1; rc=$?
check "apply ohne MyPassport bricht sicher ab" '[ $rc -ne 0 ] && [ -f "$W/Neu/f" ]'
sed -i.bak "s|WORK_VOL=\"$W\"|WORK_VOL=\"$T/nope\"|" "$T/config.sh"
bash "$DM" maintain >/dev/null 2>&1; rc=$?
check "maintain ohne SSD beendet still (rc=0)" '[ $rc -eq 0 ]'

echo "Caches"
sed -i.bak "s|WORK_VOL=\"$T/nope\"|WORK_VOL=\"$W\"|" "$T/config.sh"
mkdir -p "$W/Projects/Alt/node_modules/x" "$W/Projects/Alt/.git"; echo a >"$W/Projects/Alt/node_modules/x/f"; echo b >"$W/Projects/Alt/main.ts"
touch -t 202501010000 "$W/Projects/Alt/main.ts" "$W/Projects/Alt/node_modules/x/f"
cout="$(bash "$DM" caches 2>&1)"
check "inaktives Projekt: node_modules gefunden" 'echo "$cout" | grep -q "Projects/Alt/node_modules"'
check "aktives Projekt nicht gelistet"           '! echo "$cout" | grep -q "Dev Sammlung"'
bash "$DM" caches --clean --yes >/dev/null 2>&1
check "caches --clean entfernt nur Cache"        '[ ! -e "$W/Projects/Alt/node_modules" ] && [ -f "$W/Projects/Alt/main.ts" ]'

echo; echo "Ergebnis: $PASS bestanden, $FAIL fehlgeschlagen"
[ "$FAIL" -eq 0 ]
