<script setup lang="ts">
import ComicPanel from '@/components/shared/ComicPanel.vue'
</script>

<template>
  <main class="legal-view">
    <ComicPanel>
      <template #title>Rechtliches</template>

      <h3>Über dieses Projekt</h3>
      <p>
        MQuiz ist ein privates, „vibecoded“ Hobbyprojekt – also mit viel KI-Unterstützung und ohne
        professionellen Anspruch entstanden. Es dient ausschließlich dem Spaß.
      </p>

      <h3>Keine kommerziellen Absichten</h3>
      <p>
        Mit diesem Spiel wird keinerlei Gewinn erzielt: keine Werbung, keine Bezahlfunktionen, kein
        Verkauf von Daten, keine sonstigen Einnahmen. Die Nutzung ist kostenlos.
      </p>

      <h3>Musik & Spotify</h3>
      <p>
        Alle Musikinhalte werden über Spotify abgespielt und gehören den jeweiligen Rechteinhabern.
        MQuiz steht in keiner Verbindung zu Spotify und wird von Spotify weder unterstützt noch
        gesponsert. Für die Wiedergabe ist ein Spotify-Premium-Konto nötig.
      </p>

      <h3>Datenschutz</h3>
      <p>
        MQuiz betreibt keinen eigenen Server und speichert keine Daten über dich. Einstellungen und
        Spielstand bleiben nur lokal in deinem Browser. Die Anmeldung und Wiedergabe laufen direkt
        über Spotify – für alles Weitere gelten deren Bestimmungen:
      </p>
      <ul>
        <li>
          <a href="https://www.spotify.com/de/legal/privacy-policy/" target="_blank" rel="noopener"
            >Spotify-Datenschutzrichtlinie</a
          >
        </li>
        <li>
          <a
            href="https://www.spotify.com/de/legal/end-user-agreement/"
            target="_blank"
            rel="noopener"
            >Spotify-Nutzungsbedingungen</a
          >
        </li>
      </ul>

      <h3>Haftung</h3>
      <p>
        Das Spiel wird ohne Gewähr bereitgestellt. Für Fehler, Ausfälle oder Inhalte externer Links
        wird keine Haftung übernommen.
      </p>

      <RouterLink :to="{ name: 'setup' }" class="legal-view__back">← Zurück zum Spiel</RouterLink>
    </ComicPanel>
  </main>
</template>

<style scoped>
.legal-view {
  max-width: 40rem;
  margin: 0 auto;
  padding: var(--space-4);
}

.legal-view h3 {
  margin: var(--space-3) 0 var(--space-2);
}

.legal-view__back {
  display: inline-block;
  margin-top: var(--space-4);
  color: var(--color-ink);
  font-weight: bold;
}
</style>
