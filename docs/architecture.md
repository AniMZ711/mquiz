# Architektur

## Bounded Contexts

- **`domain/game`** — die Spielsitzung: Schwierigkeit, Rundenzahl, abgespielte Songs,
  Aufdeck-Status. Modelliert als Event-Sourcing-Log (`model/events.ts`): jede Zustandsänderung
  ist ein `GameEvent`, der aktuelle Zustand wird per `aggregate.ts#rebuild` aus dem Log gefaltet,
  `selectors.ts` liest daraus ab (inkl. `visiblePlayedSongs`, das Titel erst nach einem
  `RevealToggled(true)`-Event zeigt — kein separates "ist versteckt"-Flag nötig).
- **`domain/music-provider`** — der Port `MusicProvider`, den jede Musikquelle implementiert.
  Aktuell: `FakeMusicProvider` (examples/, "Demo-Modus") und `SpotifyProvider`
  (infrastructure/spotify/). Das Spiel-Domain kennt nur dieses Interface, nie eine konkrete
  Quelle — ein weiterer Provider (z. B. YouTube) braucht keine Änderung an `domain/game`.
- **`domain/settings`** — Formular-/Persistenz-Belange: Schwierigkeits-Presets
  (`difficulty.ts`), Parsen von Spotify-Playlist-Links (`playlist-input.ts`), lokal
  gespeicherte zuletzt genutzte Einstellungen (`settings-repository.ts`).

## Spielfluss

`session-orchestrator.ts` ist die einzige Stelle, die einen `MusicProvider` aufruft: Track
ohne Zurücklegen auswählen → zufälligen Start-Offset berechnen → `provider.playClip()` →
`SongPlayed`-Event emittieren → nach Clip-Dauer automatisch `provider.stop()` +
`SongPlaybackStopped`-Event. Das macht ihn zum einzigen Testdouble-Seam für
TDD-London-Style-Tests (Provider wird mit `vi.fn()` gemockt).

`stores/gameSession.store.ts` ist ein dünner reaktiver Wrapper: hält das Event-Log (persistiert
in localStorage mit `schemaVersion`-Hülle für künftige Migrationen), leitet UI-Aktionen an den
Orchestrator weiter, exponiert Selektoren als Computeds.

## Spotify-Infrastruktur

`infrastructure/spotify/` komponiert drei Bausteine hinter `SpotifyProvider`:

- `SpotifyAuthClient` — Authorization Code mit PKCE, reiner Client-Flow ohne Backend.
- `SpotifyApiClient` — liest Playlist-Metadaten/-Tracks über die Web API (paginiert).
- `SpotifyWebPlaybackClient` — Wrapper um das Web Playback SDK (Geräte-Registrierung,
  Wiedergabestart mit Zeitstempel, Pause).

Siehe [spotify-setup.md](./spotify-setup.md) für die einmalige manuelle Einrichtung.

## UI

Comic-Look über zentrale Design-Tokens (`src/styles/tokens.css`) und geteilte Atome
(`ComicButton`, `ComicPanel`, `ComicBadge`) — Screens bauen damit statt mit Ad-hoc-CSS.
