<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settings.store'
import { useGameSessionStore } from '@/stores/gameSession.store'
import { useSpotifyAuthStore } from '@/stores/spotifyAuth.store'
import { ValidationError } from '@/domain/game/model/commands'
import { PlaylistInputError, parsePlaylistReference } from '@/domain/settings/playlist-input'
import { FakeMusicProvider } from '@examples/fake-music-provider/FakeMusicProvider'
import { createSpotifyProvider } from '@/infrastructure/spotify/SpotifyProvider'
import { DIFFICULTY_LABELS } from '@/domain/settings/difficulty'
import { MusicProviderError, type MusicProvider } from '@/domain/music-provider/MusicProvider'
import ComicPanel from '@/components/shared/ComicPanel.vue'
import ComicButton from '@/components/shared/ComicButton.vue'
import PlaylistInput from '@/components/setup/PlaylistInput.vue'
import DifficultyPicker from '@/components/setup/DifficultyPicker.vue'
import RoundCountPicker from '@/components/setup/RoundCountPicker.vue'
import RevealTimingPicker from '@/components/setup/RevealTimingPicker.vue'
import ClipStartPicker from '@/components/setup/ClipStartPicker.vue'
import SetupSummaryCard from '@/components/setup/SetupSummaryCard.vue'
import SpotifyLoginButton from '@/components/setup/SpotifyLoginButton.vue'

const router = useRouter()
const settings = useSettingsStore()
const gameSession = useGameSessionStore()
const spotifyAuth = useSpotifyAuthStore()

const error = ref<string | null>(null)
const starting = ref(false)

async function resume(): Promise<void> {
  await router.push({ name: gameSession.isSessionActive ? 'play' : 'summary' })
}

const canStart = (): boolean => settings.form.providerId === 'demo' || spotifyAuth.isAuthenticated

async function start(): Promise<void> {
  error.value = null
  starting.value = true
  let provider: MusicProvider | null = null
  let handedOver = false
  try {
    let playlistRef: string

    if (settings.form.providerId === 'spotify') {
      if (!spotifyAuth.client) throw new Error('Spotify ist nicht konfiguriert')
      provider = createSpotifyProvider(spotifyAuth.client)
      playlistRef = parsePlaylistReference(settings.form.playlistId)
    } else {
      provider = new FakeMusicProvider()
      playlistRef = 'demo'
    }

    await provider.authenticate()
    if (!provider.isAuthenticated()) {
      // Spotify redirected to its login page — nothing more to do on this page.
      return
    }

    const playlist = await provider.loadPlaylist(playlistRef)

    gameSession.configureProvider(provider)
    handedOver = true
    gameSession.startSession({
      playlist: { ...playlist, name: settings.form.playlistName || playlist.name },
      difficulty: settings.form.difficulty,
      totalRounds: settings.form.totalRounds,
      revealTiming: settings.form.revealTiming,
      clipStart: settings.form.clipStart,
    })
    settings.persist()
    await router.push({ name: 'play' })
  } catch (e) {
    if (e instanceof ValidationError || e instanceof PlaylistInputError) {
      error.value = e.message
    } else if (e instanceof MusicProviderError) {
      error.value = providerErrorMessage(e)
    } else {
      error.value = 'Start fehlgeschlagen. Bitte erneut versuchen.'
    }
  } finally {
    // A provider that never made it into the session (e.g. the playlist failed to load)
    // must release its Spotify player, or every retry leaves another one running.
    if (provider && !handedOver) provider.dispose()
    starting.value = false
  }
}

function providerErrorMessage(e: MusicProviderError): string {
  switch (e.code) {
    case 'AUTH_REQUIRED':
      return 'Spotify-Sitzung abgelaufen. Bitte erneut mit Spotify anmelden.'
    case 'PREMIUM_REQUIRED':
      return 'Für die Wiedergabe wird ein Spotify-Premium-Konto benötigt.'
    case 'NOT_FOUND':
      return 'Playlist nicht gefunden. Ist der Link richtig und die Playlist öffentlich?'
    case 'DEVICE_NOT_READY':
      return 'Spotify-Player konnte nicht gestartet werden. Bitte Seite neu laden.'
    default:
      return 'Spotify-Anfrage fehlgeschlagen. Bitte erneut versuchen.'
  }
}
</script>

<template>
  <main class="setup-view">
    <h1 class="setup-view__title">MQuiz</h1>

    <ComicPanel
      v-if="gameSession.isSessionActive || gameSession.state.status === 'ended'"
      class="setup-view__resume"
    >
      <template #title>
        {{ gameSession.isSessionActive ? 'Laufendes Spiel' : 'Letztes Spiel' }}
      </template>
      <p class="setup-view__resume-meta">
        {{ gameSession.state.config?.playlistName }} ·
        {{ gameSession.state.config ? DIFFICULTY_LABELS[gameSession.state.config.difficulty] : '' }}
        · Runde {{ gameSession.currentRound }} / {{ gameSession.state.config?.totalRounds }}
      </p>
      <ComicButton variant="accent" @click="resume">
        {{ gameSession.isSessionActive ? 'Weiterspielen' : 'Zur Auswertung' }}
      </ComicButton>
    </ComicPanel>

    <ComicPanel>
      <template #title>Neue Runde</template>

      <div class="setup-view__form">
        <fieldset class="setup-view__provider">
          <legend>Musikquelle</legend>
          <div class="setup-view__provider-options">
            <button
              type="button"
              class="setup-view__provider-option"
              :class="{
                'setup-view__provider-option--active': settings.form.providerId === 'demo',
              }"
              @click="settings.form.providerId = 'demo'"
            >
              Demo
            </button>
            <button
              type="button"
              class="setup-view__provider-option"
              :class="{
                'setup-view__provider-option--active': settings.form.providerId === 'spotify',
              }"
              @click="settings.form.providerId = 'spotify'"
            >
              Spotify
            </button>
          </div>
        </fieldset>

        <PlaylistInput
          v-if="settings.form.providerId === 'spotify'"
          v-model="settings.form.playlistId"
          label="Spotify-Playlist (Link oder ID)"
          placeholder="https://open.spotify.com/playlist/..."
        />
        <PlaylistInput
          v-else
          v-model="settings.form.playlistName"
          label="Session-Name"
          placeholder="Demo-Playlist"
        />

        <SpotifyLoginButton v-if="settings.form.providerId === 'spotify'" />

        <DifficultyPicker v-model="settings.form.difficulty" />
        <RoundCountPicker v-model="settings.form.totalRounds" />
        <ClipStartPicker v-model="settings.form.clipStart" />
        <RevealTimingPicker v-model="settings.form.revealTiming" />
      </div>

      <SetupSummaryCard
        class="setup-view__summary"
        :playlist-name="settings.form.playlistName || 'Demo-Playlist'"
        :difficulty="settings.form.difficulty"
        :total-rounds="settings.form.totalRounds"
        :reveal-timing="settings.form.revealTiming"
        :clip-start="settings.form.clipStart"
      />

      <p v-if="error" class="setup-view__error" role="alert">{{ error }}</p>

      <ComicButton variant="accent" :disabled="starting || !canStart()" @click="start">
        {{ starting ? 'Starte …' : 'Neues Spiel starten' }}
      </ComicButton>
    </ComicPanel>

    <RouterLink :to="{ name: 'legal' }" class="setup-view__legal"
      >Rechtliches & Datenschutz</RouterLink
    >
  </main>
</template>

<style scoped>
.setup-view__provider {
  border: none;
  padding: 0;
  margin: 0;
}

.setup-view__provider-options {
  display: flex;
  gap: var(--space-2);
}

.setup-view__provider-option {
  padding: var(--space-2) var(--space-3);
  background: var(--color-paper-muted);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  cursor: pointer;
  font-family: var(--font-body);
}

.setup-view__provider-option--active {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
}

.setup-view {
  max-width: 40rem;
  margin: 0 auto;
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.setup-view__title {
  font-size: clamp(3.5rem, 12vw, 6rem);
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -0.05em;
  line-height: 0.9;
  /* misregistered print: a red copy slightly off the black plate */
  text-shadow: 5px 4px 0 var(--color-accent);
  text-align: center;
  align-self: center;
  margin-top: var(--space-4);
}

.setup-view__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.setup-view__summary {
  margin: var(--space-3) 0;
}

.setup-view__resume {
  border-left: 8px solid var(--color-accent);
}

.setup-view__resume-meta {
  margin-top: 0;
}

.setup-view__legal {
  align-self: center;
  font-size: 0.875rem;
  color: var(--color-ink-muted);
}

.setup-view__error {
  color: var(--color-danger);
  font-weight: bold;
}
</style>
