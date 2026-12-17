# drive-manager Konfiguration  →  ~/.config/drive-manager/config.sh
# Exakte Volume-Namen siehst du mit:  ls /Volumes

WORK_VOL="/Volumes/Alex Scandi SSD"
BULK_VOL="/Volumes/My Passport"

# Ordnerstruktur
PROJECTS_DIR="Projects"
ARCHIVE_DIR="Archive"
BULK_OFFLOAD_DIR="Ausgelagert-von-Alex-Scandi"
BULK_BACKUP_DIR="Backups/Alex-Scandi"

# Platzwächter (Prozent frei). SSDs verlieren unter ~15–20 % frei spürbar Schreibleistung.
FREE_WARN_PCT=25
FREE_CRIT_PCT=15

# Snapshot-Aufbewahrung auf der SSD (inkrementell per Hardlinks – kostet nur geänderte Dateien)
SNAPSHOT_KEEP_DAILY=14
SNAPSHOT_KEEP_WEEKLY=8
SNAPSHOT_KEEP_MIN=3

# Caches (node_modules, Pods, DerivedData …) in Projekten, die seit CACHE_STALE_DAYS
# unverändert sind, bei kritischem Platz automatisch löschen? Jederzeit regenerierbar.
AUTO_CLEAN_CACHES=false
CACHE_STALE_DAYS=30

# ~/.claude (Einstellungen, Sessions, Projekt-Memory) mitsichern
BACKUP_CLAUDE_HOME=true

# Manuelle Overrides für Einträge im SSD-Root (Namen, durch Leerzeichen/Zeilen getrennt;
# Namen mit Leerzeichen hier nicht möglich – solche Ordner vorher umbenennen)
KEEP_ON_WORK=""
FORCE_OFFLOAD=""

# Zusätzliche Ausschlüsse für Backups (rsync-Muster)
EXTRA_EXCLUDES=""
