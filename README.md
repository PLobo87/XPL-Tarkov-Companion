# XPL Tarkov Companion

[Änderungen und Versionen](CHANGELOG.md) · Aktueller Entwicklungsstand **0.1.0 Alpha**

Ein unabhängiges Community-Projekt von XPL. Der Companion stellt Lager, Karten und Raid-Logbuch lokal bereit. XPL Relay ist eine optionale Eingabehilfe für Windows.

Der eigene Code steht unter [GNU GPL v3](LICENSE) (GPL-3.0-only). Siehe [Rechte und Drittinhalte](LIZENZHINWEISE.md) und [Nachbau und Prüfung](BUILD.md).

## Experimentalstand vom 8. Dezember 2026

- **Lager** – Mit dem Mausrad durch den Versorgungskeller fahren und Regale anklicken. Die Modelle für Medizin und Proviant stammen aus dem Projekt. Die [Weltbibel](xpl-companion/docs/Weltbibel.html) beschreibt den Betriebshof am Waldrand und seine Verbindung zum Hafen. Die HTML-Datei lässt sich lokal im Browser öffnen.
- **Aufgaben** – Bei aktiver Fenstererkennung können lesbare Ziele aus geöffneten englischen Händleraufgaben außerhalb des Raids automatisch in die Fundliste gelangen. Die Ansicht zeigt Vorrat und Abgabe getrennt. Schnelle Wechsel und unbekannte Artikel können fehlen.
- **Logbuch** – Stationen lassen sich verschieben, benennen und mit Bildern ergänzen. Die Fußspuren zwischen den Stationen sind eine Illustration. Der Companion bestimmt die Position im Spiel nicht automatisch.
- **Bildarchiv** – Unter „Lokal · Details“ lässt sich die standardmäßig ausgeschaltete Aufnahme für erkannte Raids aktivieren. Sie speichert bei voller Texterkennung und auf Wunsch zusätzlich etwa alle fünf Sekunden. Aufnahmen liegen lokal unter `xpl-companion/data/raid-trail/` in Ordnern pro Raid. Bei 1 GB werden die ältesten automatischen Aufnahmen entfernt. Ausschalten lässt vorhandene Bilder bestehen. Bilder können Spielernamen und andere persönliche Angaben enthalten.

## Transparenz

Im Kopfbereich öffnet „Details“ den Aktivitätsbericht. Er zeigt den letzten Zustand der Fenstererkennung, manuelle Bildschirmfreigaben dieser Ansicht, Relay und lokale Speicherzeiten. Das Ressourcenprotokoll ist keine vollständige Netzwerküberwachung. Spielprotokolle werden auch bei pausierter Bilderkennung lokal ausgewertet. Die automatische Fenstererkennung läuft bei aktivem Tarkov, sofern sie nicht pausiert ist. Manuelle Exporte bleiben am gewählten Ort.

## Mitwirken

Fehlerberichte und Änderungen sind willkommen. Bitte immer die betroffene Version, Schritte zum Nachstellen und erwartetes Verhalten angeben. Keine privaten Spielprotokolle, Bestände, Screenshots oder Zugangsdaten beilegen. Änderungen an Erfassung, Speicherung und Eingaben bitte mit Tests und einer Erklärung der Datenflüsse einreichen.

## Einstieg

Diese Entwicklungsfassung ist für Windows x64 und Python 3.12 vorgesehen. Das Quellpaket startet ohne persönliche Bestände und Spielgrafiken. Die Karten sind optional. Für den ersten Start siehe [Installation und Tests](BUILD.md).

| Bereich | Inhalt |
| --- | --- |
| [Companion](xpl-companion/) | Lokaler Python-Dienst, Erkennung und Raid-Logbuch |
| [Oberfläche](xpl-companion/dist/) | 3D-Lager, Regalübersicht und Aktivitätsanzeige |
| [Relay](xpl-relay/) | Optionales Windows-Add-on mit separatem Start |

[Beiträge einreichen](CONTRIBUTING.md) · [Sicherheit und Datenschutz](SECURITY.md)
