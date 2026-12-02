# MQuiz

Ein Hitster-artiges Musikquiz: Ein Host-Bildschirm spielt kurze Clips aus einer Playlist,
alle Mitspieler schreiben ihre Tipps auf Papier, ein Schiedsrichter prüft sie bei Bedarf über
eine aufdeckbare Liste der gespielten Songs. Vue-3-SPA, läuft rein im Browser.

## Schnellstart

```bash
npm install
npm run dev
```

Öffnet standardmäßig im **Demo-Modus** (eingebaute Beispiel-Tracks, kein Spotify-Login nötig) —
Schwierigkeit und Rundenzahl wählen, "Spiel starten" klicken.

Für echte Spotify-Playlists siehe [docs/spotify-setup.md](docs/spotify-setup.md).

## Scripts

| Befehl                 | Zweck                                                     |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Dev-Server                                                |
| `npm run build`        | Typecheck + Produktions-Build                             |
| `npm test`             | Tests einmal ausführen                                    |
| `npm run test:watch`   | Tests im Watch-Modus                                      |
| `npm run lint`         | ESLint                                                    |
| `npm run format`       | Prettier                                                  |
| `npm run typecheck`    | Nur Typprüfung                                            |
| `npm run redirect-uri` | Zeigt die Spotify-Redirect-URI für den aktuellen Dev-Port |

## Architektur

Siehe [docs/architecture.md](docs/architecture.md).
