#!/bin/bash
# Installiert drive-manager + launchd-Agent (täglich 12:37 und bei jedem Anschließen eines Laufwerks).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
BIN="$HOME/.local/bin/drive-manager"
CONF_DIR="$HOME/.config/drive-manager"
LABEL="com.user.drive-manager"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/drive-manager.log"

[ "$(uname -s)" = Darwin ] || { echo "Nur für macOS."; exit 1; }

if [ "${1:-}" = --uninstall ]; then
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST" "$BIN"
  echo "Deinstalliert (Konfiguration in $CONF_DIR bleibt erhalten)."
  exit 0
fi

# rsync ≥ 3 sicherstellen
if ! { /opt/homebrew/bin/rsync --version 2>/dev/null || /usr/local/bin/rsync --version 2>/dev/null; } | grep -q 'version 3'; then
  if command -v brew >/dev/null 2>&1; then
    echo "→ Installiere rsync 3 via Homebrew…"; brew install rsync
  else
    echo "Homebrew fehlt. Installiere es (https://brew.sh) und führe dann aus: brew install rsync"; exit 1
  fi
fi

mkdir -p "$(dirname "$BIN")" "$CONF_DIR" "$(dirname "$PLIST")" "$(dirname "$LOG")"
install -m 0755 "$HERE/drive-manager.sh" "$BIN"
if [ ! -f "$CONF_DIR/config.sh" ]; then
  cp "$HERE/config.example.sh" "$CONF_DIR/config.sh"
  echo "→ Konfiguration angelegt: $CONF_DIR/config.sh"
fi

cat >"$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$BIN</string><string>maintain</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>12</integer><key>Minute</key><integer>37</integer></dict>
  <key>StartOnMount</key><true/>
  <key>RunAtLoad</key><false/>
  <key>Nice</key><integer>10</integer>
  <key>LowPriorityIO</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"

# Keine .DS_Store-Dateien auf USB-Laufwerken (weniger Schreiblast/Unordnung)
defaults write com.apple.desktopservices DSDontWriteUSBStores -bool true

cat <<EOF

✓ drive-manager installiert: $BIN
✓ launchd-Agent aktiv: täglich 12:37 + bei jedem Laufwerks-Mount (niedrige IO-Priorität)

Nächste Schritte:
  1. Volume-Namen prüfen:   ls /Volumes   →  ggf. in $CONF_DIR/config.sh anpassen
  2. Bestandsaufnahme:      drive-manager status
  3. Trockenlauf:           drive-manager plan
  4. Umsetzen:              drive-manager apply
  5. Erstes Backup:         drive-manager backup --force

Hinweis: macOS fragt beim ersten Hintergrundlauf nach Zugriff auf
„Wechseldatenträger" für bash – bitte erlauben (Systemeinstellungen →
Datenschutz & Sicherheit → Dateien und Ordner bzw. Festplattenvollzugriff für /bin/bash).
EOF
case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *)
  echo; echo "Tipp: ~/.local/bin zum PATH hinzufügen:  echo 'export PATH=\"\$HOME/.local/bin:\$PATH\"' >> ~/.zshrc";;
esac
