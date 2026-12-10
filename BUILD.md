# Nachbau und Prüfung unter Windows

Voraussetzungen sind Windows x64, Python 3.12 x64 mit pip, ein Chromium-Browser und für Relay der .NET-Framework-Compiler unter Framework64. Für den Companion ist keine Codex-Installation erforderlich, wenn man app.py direkt startet. Alle Befehle im entpackten Projektordner in PowerShell ausführen.

## Companion

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r xpl-companion\requirements.txt
cd xpl-companion
New-Item -ItemType Directory -Force vendor | Out-Null
if (!(Test-Path dist\bestand.json)) { Copy-Item dist\bestand.example.json dist\bestand.json }
..\.venv\Scripts\python.exe -B -X utf8 app.py
```

Die Installation lädt Python-Pakete aus dem Internet. Nach dem Start öffnet sich der lokale Dienst auf 127.0.0.1, Port 28742. Eine bereits laufende Instanz belegt diesen Port. Für einen isolierten Test ein separates Windows-Benutzerkonto ohne laufende Companion-Instanz verwenden. Die App liest vorhandene Spielprotokolle und verarbeitet bei aktiver Erkennung das Tarkov-Fenster. Keine Administratorrechte erforderlich.

Das Quellpaket enthält keine persönlichen Daten oder Spielgrafiken. Ohne Karten startet die Lageransicht. Die kartenabhängige Fundortsuche benötigt zusätzliche Daten. Optional im Ordner xpl-companion mit Node 20 oder neuer über `node tools/maps.mjs` die unterstützten Karten laden. Dabei werden externe Quellen kontaktiert. Lizenz und Herkunft stehen in dist/maps/credits.html. Interchange, historische Referenzdaten und die vollständigen lokalen Grafiken sind im Paket nicht vorinstalliert.

## Relay

Im Projektstamm PowerShell-Skript `.\build.ps1` ausführen. Die zwei Programme und SHA-256-Prüfwerte entstehen unter build. Das Skript ersetzt keine installierte Anwendung. Für den optionalen Start über Sync die beiden ausführbaren Dateien in einer frischen Arbeitskopie nach xpl-relay kopieren. Die optionale MCP-Anbindung benötigt zusätzlich mcp==1.30.0. Sie wird für den Companion nicht benötigt. Die Relay-Tests im Programm können echte Eingaben auslösen. Keine gespeicherten Bildschirmpositionen blind verwenden.

## Tests ohne laufendes Spiel

Nach Einrichtung des Companion im Ordner xpl-companion ausführen.

```powershell
..\.venv\Scripts\python.exe -B -m unittest test_relay_addon
..\.venv\Scripts\python.exe -B test_sight.py
..\.venv\Scripts\python.exe -B test_sync.py
..\.venv\Scripts\python.exe -B test_wheel.py
..\.venv\Scripts\python.exe -B -X utf8 -m unittest test_adaptive test_task_sync test_trail
..\.venv\Scripts\python.exe -B -X utf8 test_lager_profiles.py
node test_diary.cjs
node test_tasks.cjs
```

Die Skripte verwenden Testdaten und simulierte Eingaben. Für die beiden JavaScript-Tests genügt Node.js ab Version 20. Das Lagerprofil „Scrollsprung“ simuliert absichtlich eine Lücke. Der Test erwartet in diesem Fall fehlende Gegenstände und eine erkannte Lücke. Das separate test_mcp.py gehört zum interaktiven Labor und wird hier ausgelassen.

## Grenzen der Prüfung

Die lokale Entwicklungsversion nutzt zusätzliche, getrennt lizenzierte Daten und teilweise vorinstallierte Abhängigkeiten. Der dokumentierte Build ist kein Nachweis der Bytegleichheit mit bereits installierten EXE-Dateien. Der ältere C#-Compiler kann beispielsweise Zeitstempel einbetten. Die SHA-256-Prüfsumme des Quellarchivs dient der Integritätsprüfung. Sie ist keine digitale Signatur.

## Alpha prüfen

Im Ordner `xpl-companion` mit aktivierter virtueller Umgebung unter Windows ausführen.

```powershell
python -B -X utf8 -m unittest discover
Get-ChildItem test*.cjs | ForEach-Object { node $_.FullName; if ($LASTEXITCODE) { throw $_.Name } }
```

Die Kartenliste und die optionalen Spielbildkataloge sind im öffentlichen Quellstand leer. Die Tests verwenden dafür Beispieldaten. Die Skripte in `tools/update_*.py` laden öffentliche Kataloge bei Bedarf separat. Rechte und Nutzungsbedingungen der Datenquellen vor der Weitergabe prüfen.
