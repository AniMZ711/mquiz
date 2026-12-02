<script setup lang="ts">
import ComicButton from '@/components/shared/ComicButton.vue'
import ComicBadge from '@/components/shared/ComicBadge.vue'
import { useSpotifyAuthStore } from '@/stores/spotifyAuth.store'

const spotifyAuth = useSpotifyAuthStore()
</script>

<template>
  <div class="spotify-login">
    <ComicBadge v-if="spotifyAuth.isAuthenticated" variant="accent"
      >✓ Mit Spotify verbunden</ComicBadge
    >
    <ComicButton v-else :disabled="!spotifyAuth.isConfigured" @click="spotifyAuth.login()">
      Mit Spotify anmelden
    </ComicButton>
    <p v-if="!spotifyAuth.isConfigured" class="spotify-login__hint">
      VITE_SPOTIFY_CLIENT_ID ist nicht konfiguriert — siehe docs/spotify-setup.md
    </p>
  </div>
</template>

<style scoped>
.spotify-login {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  align-items: flex-start;
}

.spotify-login__hint {
  font-size: 0.85rem;
  opacity: 0.8;
}
</style>
