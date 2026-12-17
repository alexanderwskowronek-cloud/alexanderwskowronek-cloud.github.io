# Speicher-Strategie: Alex Scandi SSD (Arbeit) + MyPassport (Bulk)

## 1. Alignment

**Ziel / Erfolgskriterien**
- Auf der Alex Scandi SSD liegen **ausschließlich** App-Projekte, Claude-Code-Projekte und deren Sicherungen.
- Immer **≥ 25 % frei** (Warnung darunter), nie unter 15 % (automatische Gegenmaßnahmen).
- Alles andere liegt auf **MyPassport**, verifiziert kopiert, nichts geht verloren.
- Läuft nach einmaliger Einrichtung **ohne Zutun** und meldet sich nur bei Handlungsbedarf.

**Annahmen** (bitte prüfen)
- A1: Mac mit macOS, Homebrew vorhanden oder installierbar.
- A2: Volume-Namen `Alex Scandi SSD` und `My Passport` (Fallback-Erkennung: `*Scandi*` / `*Passport*`). Prüfen mit `ls /Volumes`.
- A3: MyPassport ist eine HDD und ist größer als die SSD.

**Risiken & Trade-offs**
- **Ein Backup auf derselben SSD ist kein Backup.** Fällt die SSD aus, sind Original und Snapshots weg. Deshalb wird jede Sicherung zusätzlich auf MyPassport gespiegelt. Das widerspricht leicht der Regel „alles andere auf MyPassport“, ist aber notwendig (3-2-1-Prinzip). *Empfehlung:* zusätzlich alle Repos auf GitHub pushen; das ist die dritte, externe Kopie.
- Die Projekt-Erkennung arbeitet mit Heuristik (`.git`, `package.json`, `pubspec.yaml`, `*.xcodeproj`, `CLAUDE.md` …). Grenzfälle steuerst du über `KEEP_ON_WORK` und `FORCE_OFFLOAD`.
- NTFS ist unter macOS nur lesbar. Das Tool bricht dann sicher ab.

**Empfohlener Ansatz:** ein einziges, abhängigkeitsarmes Bash-Tool (nur `rsync` 3 aus Homebrew) plus launchd-Agent. Keine Drittanbieter-App, kein Daemon mit Root-Rechten, alles im Log nachvollziehbar.

## 2. Zielarchitektur

```
Alex Scandi SSD  (APFS, nur Arbeit)          My Passport  (Bulk)
├── Projects/        ← aktive Repos           ├── Ausgelagert-von-Alex-Scandi/  ← alles Nicht-Projekt
│   ├── MeineApp/                             └── Backups/Alex-Scandi/
│   └── …                                         ├── Projects/        ← Spiegel (täglich)
├── Archive/snapshots/                            ├── claude-home/     ← Spiegel ~/.claude
│   └── 2026-12-17_123700/  ← inkrementell        └── _geaendert-oder-geloescht/<Zeit>/
│       ├── Projects/        (Hardlinks)               ← jede überschriebene/gelöschte Datei
│       └── claude-home/     (~/.claude)
└── .drive-manager/  (Status)
```

**Was gesichert wird:** Quellcode inkl. `.git` und `~/.claude` (Einstellungen, Sessions, Projekt-Memory).
**Was nicht gesichert wird:** regenerierbare Ordner (`node_modules`, `Pods`, `DerivedData`, `.next`, `.gradle`, `.venv`, `.dart_tool` …) und Zugangsdaten (`.credentials.json`).

**Automatik (launchd, niedrige IO-Priorität, stört die Arbeit nicht):** täglich 12:37 und bei jedem Anschließen eines Laufwerks:
1. Snapshot (frühestens alle 6 h), Rotation: 14 tägliche + 8 wöchentliche
2. Spiegel auf MyPassport (falls angeschlossen)
3. Platzwächter: < 25 % → Mitteilung · < 15 % → Snapshots auf 3 reduzieren (nur wenn der Spiegel ≤ 7 Tage alt ist), optional Caches inaktiver Projekte löschen
4. Prüfung, ob Fremddaten auf der SSD gelandet sind → Mitteilung

## 3. Umsetzung (≈ 15 Minuten)

```bash
cd ssd-drive-manager && ./install.sh
```

```bash
ls /Volumes
```
Weichen die Namen ab, `~/.config/drive-manager/config.sh` anpassen.

```bash
drive-manager status
```

```bash
drive-manager plan
```
Der Trockenlauf zeigt jeden Eintrag im SSD-Root: **→ Projekt** (wird nach `Projects/` einsortiert, sofort, ohne Kopie) oder **→ Auslagern** (geht auf MyPassport). Grenzfälle in der Konfiguration übersteuern.

```bash
drive-manager apply
```
Kopiert mit rsync, **verifiziert per Prüfsumme** und löscht erst dann die Quelle. Bei Namenskonflikten wird nie überschrieben.

```bash
drive-manager backup --force
```
Erster Snapshot und erster Spiegel.

Danach: nichts mehr tun. Bei Bedarf `drive-manager caches` (Anzeige) oder `drive-manager caches --clean`.

## 4. Performance-Härtung (einmalig, manuell; Wirkung absteigend)

1. **SSD als APFS formatieren**, falls `status` etwas anderes zeigt (exFAT ist auf dem Mac deutlich langsamer bei vielen kleinen Dateien wie `node_modules`, hat kein Journaling und keine Hardlinks). Ablauf: `apply` → `backup --force` (Spiegel auf MyPassport) → im Festplattendienstprogramm „Darstellung → Alle Geräte“, das **physische Gerät** wählen → Löschen → *APFS*, *GUID-Partitionstabelle*, gleicher Name → Inhalt von `MyPassport/Backups/Alex-Scandi/Projects/` zurück nach `Projects/` kopieren → je Projekt `npm i` / `pod install`.
2. **Direkt an einen USB-C/Thunderbolt-Port** anschließen, ohne Hub und ohne USB-A-Adapter (sonst Drosselung auf 5 Gbit/s oder weniger).
3. **15–25 % frei halten.** Das erledigt der Platzwächter. Volle SSDs verlieren deutlich an Schreibleistung.
4. **Spotlight:** Systemeinstellungen → Spotlight → Suchschutz → `Archive/` hinzufügen (Snapshots müssen nicht indiziert werden).
5. **Time Machine:** die SSD ausschließen, wenn das Backup darüber läuft (sonst doppelte IO-Last).
6. **Caches auf der internen SSD lassen:** `~/Library/Developer/Xcode/DerivedData` und `~/.npm` sind intern schneller und belasten die externe SSD nicht.
7. `.DS_Store` auf USB-Laufwerken ist deaktiviert (macht der Installer).
8. *Optional, mit Vorsicht:* `sudo trimforce enable` aktiviert TRIM für Fremd-SSDs. Ob es über USB greift, hängt vom Gehäuse ab (UAS/UNMAP). Apple warnt ausdrücklich. Nur wenn du das bewusst willst.

## 5. Betrieb & Monitoring

| Signal | Wo |
|---|---|
| Mitteilungen (Platz, Fremddaten, Fehler) | macOS-Mitteilungszentrale |
| Vollständiges Log | `~/Library/Logs/drive-manager.log` (rotiert ab 5 MB) |
| Zustand auf einen Blick | `drive-manager status` |

**Wiederherstellen:** Ordner aus `Archive/snapshots/<Datum>/Projects/…` oder `MyPassport/Backups/Alex-Scandi/…` zurückkopieren. Snapshots sind normale Ordner und brauchen kein Spezialwerkzeug.

**Deinstallieren:** `./install.sh --uninstall` (Daten und Konfiguration bleiben unangetastet).

## 6. Qualitätssicherung

```bash
bash test/run-tests.sh
```
30 End-to-End-Tests mit simulierten Laufwerken: Klassifikation, verifiziertes Verschieben, Namen mit Leerzeichen, Kollisionsschutz, Hardlink-Inkremente, Versionierung im Spiegel, Rotation, fehlende Laufwerke, Cache-Bereinigung. Zusätzlich ist shellcheck sauber.

## 7. Roadmap (optional)

- **V1.1:** wöchentlicher Bericht per Mitteilung (Wachstum je Projekt, Top-Speicherfresser).
- **V1.2:** `git status`-Check vor dem Backup: Warnung bei Projekten mit ungepushten Commits (verbessert die externe dritte Kopie).
- **V2:** Spiegel auf MyPassport ebenfalls als Hardlink-Snapshots, sobald MyPassport als APFS formatiert ist.
