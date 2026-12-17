#!/bin/bash
# =============================================================================
# drive-manager — hält die Arbeits-SSD schlank & schnell, lagert alles andere aus.
#
#   Arbeits-SSD (WORK_VOL): nur App-/Claude-Code-Projekte + deren Snapshots
#   Bulk-HDD    (BULK_VOL): alles andere + Zweitkopie aller Projekte (3-2-1)
#
# Sicherheitsprinzipien:
#   * Standard ist Trockenlauf (plan). Verschieben nur mit `apply`.
#   * Quelle wird erst gelöscht, nachdem die Kopie per Prüfsumme verifiziert ist.
#   * Keine Löschung von Projektdaten. Caches nur mit AUTO_CLEAN_CACHES=true.
#   * Kompatibel mit macOS /bin/bash 3.2 (keine assoziativen Arrays etc.).
# =============================================================================
set -euo pipefail
IFS=$'\n\t'

VERSION="1.0.0"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH:-}"

CONFIG_FILE="${DM_CONFIG:-$HOME/.config/drive-manager/config.sh}"

# ---------------------------------------------------------------- Defaults ---
WORK_VOL="/Volumes/Alex Scandi SSD"
BULK_VOL="/Volumes/My Passport"
WORK_VOL_GLOB="/Volumes/*Scandi*"     # Fallback-Erkennung, falls Name abweicht
BULK_VOL_GLOB="/Volumes/*Passport*"

PROJECTS_DIR="Projects"               # aktive Projekte auf der SSD
ARCHIVE_DIR="Archive"                 # lokale Snapshots auf der SSD
BULK_OFFLOAD_DIR="Ausgelagert-von-Alex-Scandi"
BULK_BACKUP_DIR="Backups/Alex-Scandi"

FREE_WARN_PCT=25                      # darunter: Benachrichtigung
FREE_CRIT_PCT=15                      # darunter: Snapshots ausdünnen etc.
SNAPSHOT_KEEP_DAILY=14
SNAPSHOT_KEEP_WEEKLY=8
SNAPSHOT_KEEP_MIN=3                   # Untergrenze bei Platznot
MIN_BACKUP_INTERVAL_H=6               # launchd feuert auch bei jedem Mount
MIRROR_MAX_AGE_DAYS=7                 # Snapshots nur ausdünnen, wenn Spiegel frisch
AUTO_CLEAN_CACHES=false               # node_modules etc. in inaktiven Projekten löschen
CACHE_STALE_DAYS=30
LARGE_FILE_MB=500                     # große Medien in Projects melden
BACKUP_CLAUDE_HOME=true               # ~/.claude + ~/.claude.json sichern

PROJECT_MARKERS=".git package.json pubspec.yaml app.json eas.json Podfile Package.swift
Cargo.toml go.mod pyproject.toml requirements.txt build.gradle build.gradle.kts
settings.gradle CLAUDE.md .claude deno.json Gemfile composer.json tsconfig.json
*.xcodeproj *.xcworkspace next.config.js next.config.mjs next.config.ts vite.config.ts"

# Regenerierbare Verzeichnisse: nie gesichert, optional bereinigt.
CACHE_DIRS="node_modules .next .nuxt .turbo .expo .gradle DerivedData Pods .venv venv
__pycache__ .pytest_cache .parcel-cache .svelte-kit .dart_tool .build"

SYSTEM_ENTRIES=".Spotlight-V100 .fseventsd .Trashes .TemporaryItems .DocumentRevisions-V100
.DS_Store .VolumeIcon.icns .apdisk .com.apple.timemachine.donotpresent .drive-manager
System Volume Information \$RECYCLE.BIN .PKInstallSandboxManager lost+found"

KEEP_ON_WORK=""                       # Namen auf SSD-Root, die immer bleiben
FORCE_OFFLOAD=""                      # Namen, die immer ausgelagert werden
EXTRA_EXCLUDES=""                     # weitere rsync-Excludes für Backups

case "$(uname -s)" in
  Darwin) LOG_FILE="$HOME/Library/Logs/drive-manager.log" ;;
  *)      LOG_FILE="${XDG_STATE_HOME:-$HOME/.local/state}/drive-manager.log" ;;
esac

# shellcheck source=/dev/null
[ -f "$CONFIG_FILE" ] && . "$CONFIG_FILE"

ASSUME_YES=false
QUIET=false
WORK=""
BULK=""
RSYNC_BIN=""

# ----------------------------------------------------------------- Helpers ---
ts()  { date '+%Y-%m-%d %H:%M:%S'; }
log() {
  mkdir -p "$(dirname "$LOG_FILE")"
  printf '%s [%s] %s\n' "$(ts)" "$1" "$2" >>"$LOG_FILE"
  if [ "$QUIET" != true ] || [ "$1" != INFO ]; then
    printf '[%s] %s\n' "$1" "$2" >&2
  fi
}
info() { log INFO "$*"; }
warn() { log WARN "$*"; }
die()  { log ERROR "$*"; notify "drive-manager: Fehler" "$*"; exit 1; }

notify() {
  if command -v osascript >/dev/null 2>&1; then
    osascript -e "display notification \"${2//\"/\'}\" with title \"${1//\"/\'}\"" >/dev/null 2>&1 || true
  fi
}

in_list() { # in_list NAME "LIST (whitespace/newline separated)"
  local needle="$1" item
  local IFS=$' \n\t'
  for item in $2; do [ "$item" = "$needle" ] && return 0; done
  return 1
}

human_kb() {
  awk -v k="$1" 'BEGIN{ split("KB MB GB TB",u," "); i=1; while (k>=1024 && i<4){k/=1024;i++}
                       printf (i==1?"%d %s":"%.1f %s"), k, u[i] }'
}
size_kb() { du -sk "$1" 2>/dev/null | awk '{print $1}' || echo 0; }

free_pct() { df -Pk "$1" | awk 'NR==2{ printf "%d", ($4*100)/$2 }'; }
free_kb()  { df -Pk "$1" | awk 'NR==2{ print $4 }'; }

fs_type() { # -> apfs | hfs | exfat | msdos | ntfs | posix
  local vol="$1" t=""
  if command -v diskutil >/dev/null 2>&1; then
    t="$(diskutil info "$vol" 2>/dev/null | awk -F: '/Type \(Bundle\)/{gsub(/[ \t]/,"",$2); print tolower($2)}')"
  fi
  if [ -z "$t" ]; then
    t="$(stat -f -c %T "$vol" 2>/dev/null || echo posix)"
  fi
  case "$t" in
    apfs|hfs|exfat|msdos|ntfs) echo "$t" ;;
    vfat|fat*)                 echo msdos ;;
    fuseblk)                   echo ntfs ;;
    *)                         echo posix ;;
  esac
}

file_mtime() { stat -f %m "$1" 2>/dev/null || stat -c %Y "$1"; }

date_week() { # YYYY-MM-DD -> YYYY-WW (ISO)
  date -j -f %Y-%m-%d "$1" +%G-%V 2>/dev/null || date -d "$1" +%G-%V
}

confirm() {
  [ "$ASSUME_YES" = true ] && return 0
  [ -t 0 ] || { warn "Keine interaktive Shell – nutze --yes zur Bestätigung."; return 1; }
  local a; printf '%s [j/N] ' "$1" >&2; read -r a || return 1
  case "$a" in j|J|y|Y|ja|yes) return 0 ;; *) return 1 ;; esac
}

unique_path() { # hängt Zeitstempel an, falls Ziel existiert
  local p="$1"
  [ -e "$p" ] || { echo "$p"; return; }
  echo "${p}__$(date +%Y%m%d-%H%M%S)"
}

# ------------------------------------------------------------------ Volumes ---
resolve_vol() { # resolve_vol PREFERRED GLOB -> Pfad oder leer
  local pref="$1" glob="$2" m
  if [ -d "$pref" ]; then echo "$pref"; return; fi
  local IFS=$'\n'
  # shellcheck disable=SC2086
  for m in $(compgen -G "$glob" 2>/dev/null || true); do
    [ -d "$m" ] && { echo "$m"; return; }
  done
  echo ""
}

require_work() {
  WORK="$(resolve_vol "$WORK_VOL" "$WORK_VOL_GLOB")"
  [ -n "$WORK" ] || die "Arbeits-SSD nicht gefunden ($WORK_VOL). Angeschlossen? Name in $CONFIG_FILE prüfen."
  mkdir -p "$WORK/$PROJECTS_DIR" "$WORK/$ARCHIVE_DIR/snapshots" "$WORK/.drive-manager"
}

find_bulk() { BULK="$(resolve_vol "$BULK_VOL" "$BULK_VOL_GLOB")"; }

require_bulk() {
  find_bulk
  [ -n "$BULK" ] || die "MyPassport nicht gefunden ($BULK_VOL). Angeschlossen?"
  [ "$BULK" != "$WORK" ] || die "Arbeits- und Bulk-Laufwerk sind identisch – Konfiguration prüfen."
  [ "$(fs_type "$BULK")" != ntfs ] || die "MyPassport ist NTFS (unter macOS nur lesbar). Bitte als APFS oder exFAT formatieren."
  [ -w "$BULK" ] || die "MyPassport ist nicht beschreibbar."
}

# ------------------------------------------------------------------- rsync ---
require_rsync() {
  local c v
  for c in /opt/homebrew/bin/rsync /usr/local/bin/rsync "$(command -v rsync 2>/dev/null || true)"; do
    [ -n "$c" ] && [ -x "$c" ] || continue
    v="$("$c" --version 2>/dev/null | head -1 || true)"
    case "$v" in
      *"version 3."*|*"version 4."*) RSYNC_BIN="$c"; return 0 ;;
    esac
  done
  die "rsync ≥ 3 benötigt (macOS liefert nur 2.6.9/openrsync). Installieren: brew install rsync"
}

rsync_flags_for() { # Metadaten-Flags passend zum Ziel-Dateisystem
  case "$(fs_type "$1")" in
    apfs|hfs) echo "-aHAX" ;;
    posix)    echo "-aH" ;;
    exfat|msdos) echo "-rt --modify-window=2 --no-perms --no-owner --no-group" ;;
    *)        echo "-rt" ;;
  esac
}

cache_excludes() {
  local d IFS=$' \n\t'
  for d in $CACHE_DIRS $EXTRA_EXCLUDES; do printf -- '--exclude=%s\n' "$d"; done
  printf -- '--exclude=%s\n' ".DS_Store" "._*" "android/app/build" "ios/build"
}

# copy_verify SRC DST [move]  – kopiert, verifiziert per Prüfsumme, löscht optional die Quelle
copy_verify() {
  local src="$1" dst="$2" mode="${3:-copy}" flags out
  local IFS=$' \n\t'
  flags="$(rsync_flags_for "$(dirname "$dst")")"
  mkdir -p "$(dirname "$dst")"
  if [ -d "$src" ]; then src="${src%/}/"; dst="${dst%/}/"; fi
  info "Kopiere: $src -> $dst"
  # shellcheck disable=SC2086
  "$RSYNC_BIN" $flags --partial --info=stats1 "$src" "$dst" >>"$LOG_FILE" 2>&1 \
    || die "rsync fehlgeschlagen für $src (Details: $LOG_FILE)"
  info "Verifiziere per Prüfsumme…"
  # shellcheck disable=SC2086
  out="$("$RSYNC_BIN" $flags --dry-run --checksum --itemize-changes "$src" "$dst" 2>&1 \
        | grep -E '^(>|<|c|\*)' || true)"
  [ -z "$out" ] || die "Verifikation fehlgeschlagen – Quelle bleibt erhalten: $src"
  if [ "$mode" = move ]; then
    rm -rf "${src%/}"
    info "Verifiziert & Quelle entfernt: ${src%/}"
  fi
}

# ---------------------------------------------------------- Klassifikation ---
is_project_tree() {
  local dir="$1" m expr=() first=true
  local IFS=$' \n\t'
  for m in $PROJECT_MARKERS; do
    $first || expr+=(-o); first=false
    expr+=(-name "$m")
  done
  [ -n "$(find "$dir" -maxdepth 3 \( -name node_modules -o -name Pods -o -name .Trash \) -prune \
          -o \( "${expr[@]}" \) -print 2>/dev/null | head -1)" ]
}

classify() { # NAME -> system|managed|keep|project|offload
  local name="$1" path="$WORK/$1"
  case "$name" in ._*) echo system; return ;; esac
  in_list "$name" "$SYSTEM_ENTRIES" && { echo system; return; }
  [ "$name" = "System Volume Information" ] && { echo system; return; }
  { [ "$name" = "$PROJECTS_DIR" ] || [ "$name" = "$ARCHIVE_DIR" ]; } && { echo managed; return; }
  in_list "$name" "$FORCE_OFFLOAD" && { echo offload; return; }
  in_list "$name" "$KEEP_ON_WORK" && { echo keep; return; }
  if [ -d "$path" ] && [ ! -L "$path" ] && is_project_tree "$path"; then echo project; return; fi
  echo offload
}

work_entries() { # NUL-sicher wäre schöner; Namen mit Newline werden übersprungen
  find "$WORK" -mindepth 1 -maxdepth 1 -print 2>/dev/null | sed "s|^$WORK/||" | LC_ALL=C sort
}

# ------------------------------------------------------------------- plan ---
PLAN_FILE=""
build_plan() {
  PLAN_FILE="$(mktemp "${TMPDIR:-/tmp}/dm-plan.XXXXXX")"
  local name cls
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    cls="$(classify "$name")"
    case "$cls" in project|offload) printf '%s\t%s\n' "$cls" "$name" >>"$PLAN_FILE" ;; esac
  done < <(work_entries)
}

print_plan() {
  local cls name kb total_off=0 total_proj=0 n=0
  printf '\n%-10s %10s  %s\n' "AKTION" "GRÖSSE" "EINTRAG (SSD-Root)"
  printf '%-10s %10s  %s\n'   "------" "------" "------------------"
  while IFS=$'\t' read -r cls name; do
    kb="$(size_kb "$WORK/$name")"; n=$((n+1))
    if [ "$cls" = project ]; then
      total_proj=$((total_proj+kb)); printf '%-10s %10s  %s  →  %s/\n' "→ Projekt" "$(human_kb "$kb")" "$name" "$PROJECTS_DIR"
    else
      total_off=$((total_off+kb));   printf '%-10s %10s  %s  →  MyPassport\n' "→ Auslag." "$(human_kb "$kb")" "$name"
    fi
  done <"$PLAN_FILE"
  [ "$n" -gt 0 ] || { printf '  (nichts zu tun – SSD-Root ist sauber)\n'; }
  printf '\nIn %s einsortieren: %s · Auslagern auf MyPassport: %s (wird auf SSD frei)\n' \
    "$PROJECTS_DIR/" "$(human_kb "$total_proj")" "$(human_kb "$total_off")"
  report_large_media
  printf '\nOverrides: KEEP_ON_WORK / FORCE_OFFLOAD in %s\n\n' "$CONFIG_FILE"
}

report_large_media() {
  local hits
  hits="$(find "$WORK/$PROJECTS_DIR" \( -name node_modules -o -name .git \) -prune -o -type f -size +"${LARGE_FILE_MB}"M \
      \( -iname '*.mov' -o -iname '*.mp4' -o -iname '*.mkv' -o -iname '*.avi' -o -iname '*.zip' -o -iname '*.dmg' \
         -o -iname '*.iso' -o -iname '*.psd' -o -iname '*.raw' -o -iname '*.tar*' \) -print 2>/dev/null | head -20 || true)"
  if [ -n "$hits" ]; then
    printf '\nHinweis – große Mediendateien in %s/ (prüfen, ggf. auf MyPassport verschieben):\n' "$PROJECTS_DIR"
    printf '  %s\n' $hits
  fi
}

cmd_plan() {
  require_work
  build_plan
  printf 'Arbeits-SSD: %s  (frei: %s%%)\n' "$WORK" "$(free_pct "$WORK")"
  print_plan
  rm -f "$PLAN_FILE"
}

# ------------------------------------------------------------------ apply ---
cmd_apply() {
  require_work; require_rsync
  build_plan
  if [ ! -s "$PLAN_FILE" ]; then info "SSD-Root ist bereits sauber."; rm -f "$PLAN_FILE"; return; fi
  printf 'Arbeits-SSD: %s\n' "$WORK"
  print_plan
  if grep -q '^offload' "$PLAN_FILE"; then require_bulk; printf 'Ziel: %s/%s\n' "$BULK" "$BULK_OFFLOAD_DIR"; fi
  confirm "Plan jetzt ausführen?" || { info "Abgebrochen – nichts verändert."; rm -f "$PLAN_FILE"; return; }

  local cls name dst
  while IFS=$'\t' read -r cls name; do
    if [ "$cls" = project ]; then
      dst="$(unique_path "$WORK/$PROJECTS_DIR/$name")"
      mv "$WORK/$name" "$dst"            # gleiches Volume → atomar, sofort
      info "Projekt einsortiert: $name -> ${dst#$WORK/}"
    else
      dst="$(unique_path "$BULK/$BULK_OFFLOAD_DIR/$name")"
      copy_verify "$WORK/$name" "$dst" move
    fi
  done <"$PLAN_FILE"
  rm -f "$PLAN_FILE"
  info "Fertig. Frei auf SSD: $(free_pct "$WORK")%"
  notify "drive-manager" "Aufräumen abgeschlossen – SSD frei: $(free_pct "$WORK")%"
}

# ----------------------------------------------------------------- backup ---
last_snapshot() {
  find "$WORK/$ARCHIVE_DIR/snapshots" -mindepth 1 -maxdepth 1 -type d -name '20*' 2>/dev/null | LC_ALL=C sort | tail -1
}

cmd_backup() {
  local force="${1:-}"
  require_work; require_rsync
  local snaps="$WORK/$ARCHIVE_DIR/snapshots" prev now age_h stamp tmp
  local IFS=$' \n\t'
  prev="$(last_snapshot)"
  if [ -n "$prev" ] && [ "$force" != force ]; then
    now="$(date +%s)"; age_h=$(( (now - $(file_mtime "$prev")) / 3600 ))
    if [ "$age_h" -lt "$MIN_BACKUP_INTERVAL_H" ]; then
      info "Letzter Snapshot ist ${age_h}h alt (< ${MIN_BACKUP_INTERVAL_H}h) – übersprungen."
      mirror_to_bulk; return
    fi
  fi
  find "$snaps" -mindepth 1 -maxdepth 1 -name '.inprogress-*' -exec rm -rf {} + 2>/dev/null || true

  stamp="$(date +%Y-%m-%d_%H%M%S)"
  while [ -e "$snaps/$stamp" ]; do sleep 1; stamp="$(date +%Y-%m-%d_%H%M%S)"; done
  tmp="$snaps/.inprogress-$stamp"
  mkdir -p "$tmp"
  local excl=(); while IFS= read -r l; do excl+=("$l"); done < <(cache_excludes)
  local link=(); [ -n "$prev" ] && [ -d "$prev/Projects" ] && link=(--link-dest="$prev/Projects")
  local flags; flags="$(rsync_flags_for "$WORK")"

  info "Snapshot $stamp: $PROJECTS_DIR/ (inkrementell, Hardlinks)"
  # shellcheck disable=SC2086
  "$RSYNC_BIN" $flags --delete "${excl[@]}" "${link[@]+"${link[@]}"}" \
    "$WORK/$PROJECTS_DIR/" "$tmp/Projects/" >>"$LOG_FILE" 2>&1 || die "Snapshot fehlgeschlagen (siehe $LOG_FILE)"

  if [ "$BACKUP_CLAUDE_HOME" = true ] && [ -d "$HOME/.claude" ]; then
    local clink=(); [ -n "$prev" ] && [ -d "$prev/claude-home" ] && clink=(--link-dest="$prev/claude-home")
    info "Snapshot $stamp: ~/.claude (Claude-Code-Einstellungen, Sessions, Projekt-Memory)"
    # shellcheck disable=SC2086
    "$RSYNC_BIN" $flags --delete --exclude='.credentials.json' --exclude='statsig/' --exclude='shell-snapshots/' \
      "${clink[@]+"${clink[@]}"}" "$HOME/.claude/" "$tmp/claude-home/" >>"$LOG_FILE" 2>&1 || warn "~/.claude-Sicherung unvollständig"
    [ -f "$HOME/.claude.json" ] && cp -p "$HOME/.claude.json" "$tmp/claude-home.json" || true
  fi

  mv "$tmp" "$snaps/$stamp"
  touch "$snaps/$stamp"
  info "Snapshot fertig: $ARCHIVE_DIR/snapshots/$stamp"
  rotate_snapshots "$SNAPSHOT_KEEP_DAILY" "$SNAPSHOT_KEEP_WEEKLY"
  mirror_to_bulk
}

rotate_snapshots() { # rotate_snapshots KEEP_DAILY KEEP_WEEKLY
  local keep_d="$1" keep_w="$2" all count=0 weeks="" wk s d
  local IFS=$'\n'
  all="$(find "$WORK/$ARCHIVE_DIR/snapshots" -mindepth 1 -maxdepth 1 -type d -name '20*' | LC_ALL=C sort -r)"
  local wcount=0
  for s in $all; do
    count=$((count+1))
    [ "$count" -le "$keep_d" ] && continue
    d="$(basename "$s")"; wk="$(date_week "${d%%_*}")"
    if [ "$wcount" -lt "$keep_w" ] && ! in_list "$wk" "$weeks"; then
      weeks="$weeks $wk"; wcount=$((wcount+1)); continue
    fi
    rm -rf "$s"; info "Snapshot rotiert: $(basename "$s")"
  done
}

mirror_to_bulk() {
  find_bulk
  if [ -z "$BULK" ]; then warn "MyPassport nicht angeschlossen – Zweitkopie übersprungen."; return 0; fi
  [ "$(fs_type "$BULK")" != ntfs ] || { warn "MyPassport ist NTFS – Spiegel übersprungen."; return 0; }
  local base="$BULK/$BULK_BACKUP_DIR" stamp flags
  local IFS=$' \n\t'
  stamp="$(date +%Y-%m-%d_%H%M%S)"
  flags="$(rsync_flags_for "$BULK")"
  local excl=(); while IFS= read -r l; do excl+=("$l"); done < <(cache_excludes)
  mkdir -p "$base/Projects" "$base/_geaendert-oder-geloescht"
  info "Spiegel → MyPassport: $PROJECTS_DIR/ (Geänderte/Gelöschte werden versioniert)"
  # shellcheck disable=SC2086
  "$RSYNC_BIN" $flags --delete --backup --backup-dir="$base/_geaendert-oder-geloescht/$stamp/Projects" \
    "${excl[@]}" "$WORK/$PROJECTS_DIR/" "$base/Projects/" >>"$LOG_FILE" 2>&1 \
    || { warn "Spiegel fehlgeschlagen (siehe $LOG_FILE)"; return 0; }
  if [ "$BACKUP_CLAUDE_HOME" = true ] && [ -d "$HOME/.claude" ]; then
    # shellcheck disable=SC2086
    "$RSYNC_BIN" $flags --delete --backup --backup-dir="$base/_geaendert-oder-geloescht/$stamp/claude-home" \
      --exclude='.credentials.json' --exclude='statsig/' --exclude='shell-snapshots/' \
      "$HOME/.claude/" "$base/claude-home/" >>"$LOG_FILE" 2>&1 || warn "~/.claude-Spiegel unvollständig"
  fi
  date +%s >"$WORK/.drive-manager/last-mirror"
  info "Spiegel fertig: $base"
}

# ------------------------------------------------------------ Platzwächter ---
stale_projects() { # Projekte ohne Änderung seit CACHE_STALE_DAYS (Caches ignoriert)
  local p d prune=() first=true
  local IFS=$' \n\t'
  for d in $CACHE_DIRS; do $first || prune+=(-o); first=false; prune+=(-name "$d"); done
  while IFS= read -r p; do
    if [ -z "$(find "$p" \( "${prune[@]}" -o -name .git \) -prune -o -type f -mtime -"$CACHE_STALE_DAYS" -print 2>/dev/null | head -1)" ]; then
      echo "$p"
    fi
  done < <(find "$WORK/$PROJECTS_DIR" -mindepth 1 -maxdepth 1 -type d 2>/dev/null)
}

cache_report() { # cache_report [clean] – letzte Zeile = Summe in KB
  local mode="${1:-}" p c hit total=0 kb names=() first=true
  local IFS=$' \n\t'
  for c in $CACHE_DIRS; do $first || names+=(-o); first=false; names+=(-name "$c"); done
  while IFS= read -r p; do
    while IFS= read -r hit; do
      [ -n "$hit" ] || continue
      kb="$(size_kb "$hit")"; total=$((total+kb))
      if [ "$mode" = clean ]; then rm -rf "$hit"; info "Cache entfernt ($(human_kb "$kb")): ${hit#"$WORK"/}"
      else printf '  %10s  %s\n' "$(human_kb "$kb")" "${hit#"$WORK"/}"; fi
    done < <(find "$p" -type d \( "${names[@]}" \) -prune -print 2>/dev/null)
  done < <(stale_projects)
  echo "$total"
}

space_guard() {
  local pct last now age
  pct="$(free_pct "$WORK")"
  if [ "$pct" -ge "$FREE_WARN_PCT" ]; then info "Platz OK: ${pct}% frei."; return; fi
  warn "Arbeits-SSD nur noch ${pct}% frei (Schwelle ${FREE_WARN_PCT}%)."
  notify "Alex Scandi SSD: ${pct}% frei" "Führe 'drive-manager plan' und 'drive-manager caches' aus."
  [ "$pct" -lt "$FREE_CRIT_PCT" ] || return 0

  last="$(cat "$WORK/.drive-manager/last-mirror" 2>/dev/null || echo 0)"; now="$(date +%s)"
  age=$(( (now - last) / 86400 ))
  if [ "$age" -le "$MIRROR_MAX_AGE_DAYS" ]; then
    warn "Kritisch – dünne lokale Snapshots auf $SNAPSHOT_KEEP_MIN aus (Zweitkopie ist ${age} Tage alt)."
    rotate_snapshots "$SNAPSHOT_KEEP_MIN" 0
  else
    warn "Kritisch, aber Zweitkopie auf MyPassport ist ${age} Tage alt – Snapshots bleiben. MyPassport anschließen!"
  fi
  if [ "$AUTO_CLEAN_CACHES" = true ]; then cache_report clean >/dev/null; fi
  pct="$(free_pct "$WORK")"
  [ "$pct" -ge "$FREE_CRIT_PCT" ] || notify "Alex Scandi SSD kritisch: ${pct}% frei" "Manuelles Eingreifen nötig – siehe drive-manager status."
}

# ------------------------------------------------------------- Befehle ------
cmd_maintain() {
  QUIET=true
  WORK="$(resolve_vol "$WORK_VOL" "$WORK_VOL_GLOB")"
  [ -n "$WORK" ] || exit 0                    # launchd-Mount-Trigger für andere Volumes
  acquire_lock
  require_work
  cmd_backup
  space_guard
  build_plan
  if [ -s "$PLAN_FILE" ]; then
    local n; n="$(wc -l <"$PLAN_FILE" | tr -d ' ')"
    notify "Alex Scandi SSD" "$n Eintrag/Einträge gehören nicht auf die SSD – 'drive-manager plan' ausführen."
    warn "$n Policy-Verstöße auf SSD-Root (drive-manager plan)."
  fi
  rm -f "$PLAN_FILE"
}

cmd_caches() {
  require_work
  printf 'Regenerierbare Caches in Projekten ohne Änderung seit %s Tagen:\n' "$CACHE_STALE_DAYS"
  local total; total="$(cache_report | tee /dev/stderr | tail -1)"
  printf 'Summe: %s\n' "$(human_kb "$total")"
  if [ "${1:-}" = --clean ] && [ "$total" -gt 0 ]; then
    confirm "Diese Caches löschen? (per npm/pod/gradle jederzeit wiederherstellbar)" && cache_report clean >/dev/null
  fi
}

cmd_status() {
  local f
  WORK="$(resolve_vol "$WORK_VOL" "$WORK_VOL_GLOB")"; find_bulk
  printf 'drive-manager %s\n\n' "$VERSION"
  for f in WORK BULK; do
    local p; eval "p=\$$f"
    local label; [ "$f" = WORK ] && label="Arbeits-SSD " || label="MyPassport  "
    if [ -z "$p" ]; then printf '%s nicht angeschlossen\n' "$label"; continue; fi
    printf '%s %s  [%s]  frei: %s (%s%%)\n' "$label" "$p" "$(fs_type "$p")" "$(human_kb "$(free_kb "$p")")" "$(free_pct "$p")"
  done
  [ -n "$WORK" ] || return 0
  [ "$(fs_type "$WORK")" = apfs ] || printf '\n⚠  Arbeits-SSD ist nicht APFS – für maximale Performance auf APFS umformatieren (siehe README).\n'
  local snaps last lm
  snaps="$(find "$WORK/$ARCHIVE_DIR/snapshots" -mindepth 1 -maxdepth 1 -type d -name '20*' 2>/dev/null | wc -l | tr -d ' ')"
  last="$(last_snapshot)"; lm="$(cat "$WORK/.drive-manager/last-mirror" 2>/dev/null || echo)"
  printf '\nSnapshots auf SSD: %s   letzter: %s\n' "$snaps" "${last:+$(basename "$last")}"
  if [ -n "$lm" ]; then printf 'Letzte Zweitkopie auf MyPassport: vor %s Tag(en)\n' $(( ($(date +%s) - lm) / 86400 ))
  else printf 'Letzte Zweitkopie auf MyPassport: noch nie\n'; fi
  printf 'Projekte: %s\n' "$(find "$WORK/$PROJECTS_DIR" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | wc -l | tr -d ' ')"
}

LOCK_DIR=""
acquire_lock() {
  LOCK_DIR="${TMPDIR:-/tmp}/drive-manager.lock"
  if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    local pid; pid="$(cat "$LOCK_DIR/pid" 2>/dev/null || echo)"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then info "Läuft bereits (PID $pid)."; exit 0; fi
    rm -rf "$LOCK_DIR"; mkdir "$LOCK_DIR"
  fi
  echo $$ >"$LOCK_DIR/pid"
  trap 'rm -rf "$LOCK_DIR"' EXIT INT TERM
}

rotate_log() {
  [ -f "$LOG_FILE" ] || return 0
  [ "$(size_kb "$LOG_FILE")" -lt 5120 ] || mv -f "$LOG_FILE" "$LOG_FILE.1"
}

usage() {
  cat <<EOF
drive-manager $VERSION – Arbeits-SSD schlank halten, alles andere auf MyPassport

Befehle:
  status            Laufwerke, freier Platz, Snapshots, letzte Zweitkopie
  plan              Trockenlauf: was gehört nicht auf die SSD? (verändert nichts)
  apply [--yes]     Plan ausführen: Projekte einsortieren, Rest verifiziert auslagern
  backup [--force]  Snapshot von Projects/ + ~/.claude, Rotation, Spiegel auf MyPassport
  caches [--clean]  Regenerierbare Caches inaktiver Projekte anzeigen/löschen
  maintain          Vollautomatischer Lauf (für launchd): backup + Platzwächter + Prüfung

Konfiguration: $CONFIG_FILE
Log:           $LOG_FILE
EOF
}

main() {
  local cmd="${1:-help}"; shift || true
  local a
  for a in "$@"; do
    case "$a" in
      --yes|-y) ASSUME_YES=true ;;
      --force)  ;;
      --clean)  ;;
      *) ;;
    esac
  done
  rotate_log
  case "$cmd" in
    status)   cmd_status ;;
    plan)     cmd_plan ;;
    apply)    acquire_lock; cmd_apply ;;
    backup)   acquire_lock; if in_list --force "$*"; then cmd_backup force; else cmd_backup; fi ;;
    caches)   if in_list --clean "$*"; then cmd_caches --clean; else cmd_caches; fi ;;
    maintain) cmd_maintain ;;
    version)  echo "$VERSION" ;;
    help|-h|--help) usage ;;
    *) usage; exit 2 ;;
  esac
}

main "$@"
