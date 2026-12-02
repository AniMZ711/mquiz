# Spotify-Setup

Damit der "Spotify"-Modus funktioniert, braucht es einmalig:

1. Ein **Spotify-Premium-Konto** für das Host-Gerät (Pflicht für Wiedergabesteuerung über die Web API).
2. Eine App im [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) anlegen.
   Die **Client ID** notieren — kein Client Secret nötig, da PKCE ein "public client"-Flow ist.
3. Redirect-URIs im Dashboard eintragen:
   - Lokal: `http://127.0.0.1:5173/callback` (Port an den tatsächlichen Vite-Dev-Port anpassen —
     `localhost` wird von Spotify nicht mehr akzeptiert, es muss `127.0.0.1` sein).
   - Produktiv: `https://<deployed-domain>/callback` (HTTPS ist Pflicht).
4. Im Dashboard unter "Users and Access" (Development Mode, auf 5 Nutzer begrenzt) das eigene
   Spotify-Konto als Tester freischalten.
5. Die Client ID als Umgebungsvariable setzen — Datei `.env` im Projekt-Root (wird nicht committet):

   ```
   VITE_SPOTIFY_CLIENT_ID=deine-client-id
   ```

6. Dev-Server neu starten (`npm run dev`), damit Vite die Variable einliest.

Ohne gesetzte `VITE_SPOTIFY_CLIENT_ID` bleibt der Spotify-Tab in der App nutzbar, aber der
"Mit Spotify anmelden"-Button bleibt deaktiviert und zeigt einen Hinweis.

## Am Party-Tag

- Browser auf dem Host-Gerät mit dem freigeschalteten Premium-Konto bei Spotify einloggen lassen.
- Keine Werbeblocker, die `sdk.scdn.co` blockieren — sonst lädt das Web Playback SDK nicht.
