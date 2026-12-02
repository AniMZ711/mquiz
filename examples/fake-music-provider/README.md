# FakeMusicProvider

A `MusicProvider` implementation with no real audio or network calls. It serves two purposes:

1. **Demo Mode** — lets the Setup screen run the full game flow (pick difficulty/rounds, play
   rounds, Stop & Reveal, summary) without a Spotify login, using a small built-in track list.
   There is no actual sound; clip timing still runs via the session orchestrator's timer.
2. **Template for a future provider** — copy this file's shape when adding a second real
   provider (e.g. YouTube): implement `authenticate`, `isAuthenticated`, `loadPlaylist`,
   `playClip`, `stop`, and the `on`/`off` event subscriptions against `MusicProviderEventMap`.

It is intentionally **not** reused as the test double for `GameSessionOrchestrator` unit tests —
those mock `MusicProvider` directly with `vi.fn()` (TDD London School), keeping domain tests
isolated from this example implementation.
