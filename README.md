# XPL Tarkov Companion

Ein unabhängiges Community-Projekt von Patrick Loboda. Der Companion stellt Lager, Karten und Raid-Logbuch lokal bereit. XPL Relay ist eine optionale Eingabehilfe für Windows.

Der eigene Code steht unter [GNU GPL v3](LICENSE) (GPL-3.0-only). Siehe [Rechte und Drittinhalte](LIZENZHINWEISE.md) und [Nachbau und Prüfung](BUILD.md).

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
