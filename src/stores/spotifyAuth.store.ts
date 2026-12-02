import { markRaw, ref } from 'vue'
import { defineStore } from 'pinia'
import { SpotifyAuthClient } from '@/infrastructure/spotify/SpotifyAuthClient'

const SPOTIFY_SCOPES = [
  'streaming',
  'user-modify-playback-state',
  'user-read-playback-state',
  'user-read-email',
  'user-read-private',
  'playlist-read-private',
  'playlist-read-collaborative',
]

export const useSpotifyAuthStore = defineStore('spotifyAuth', () => {
  const clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID
  const redirectUri = `${window.location.origin}/callback`

  const client = clientId
    ? markRaw(new SpotifyAuthClient({ clientId, redirectUri, scopes: SPOTIFY_SCOPES }))
    : null

  const isConfigured = client !== null
  const isAuthenticated = ref(client?.isAuthenticated() ?? false)
  // The refresh token was rejected and the login cleared: show the login button again.
  client?.onSessionLost(() => {
    isAuthenticated.value = false
  })

  async function login(): Promise<void> {
    if (!client) throw new Error('VITE_SPOTIFY_CLIENT_ID ist nicht gesetzt')
    window.location.assign(await client.buildAuthorizeUrl())
  }

  async function handleCallback(callbackUrl: string): Promise<void> {
    if (!client) throw new Error('VITE_SPOTIFY_CLIENT_ID ist nicht gesetzt')
    await client.handleRedirectCallback(callbackUrl)
    isAuthenticated.value = true
  }

  function logout(): void {
    client?.logout()
    isAuthenticated.value = false
  }

  return { client, isConfigured, isAuthenticated, login, handleCallback, logout }
})
