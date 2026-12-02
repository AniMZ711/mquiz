import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import type {
  AccessTokenOptions,
  FetchLike,
  SpotifyTokenResponse,
  StoredSpotifyToken,
} from './types'

const AUTH_BASE = 'https://accounts.spotify.com'
const TOKEN_STORAGE_KEY = 'mquiz.spotifyAuth.token.v1'
const PENDING_LOGIN_STORAGE_KEY = 'mquiz.spotifyAuth.pendingLogin.v1'
const REFRESH_MARGIN_MS = 5 * 60 * 1000

export interface SpotifyAuthConfig {
  clientId: string
  redirectUri: string
  scopes: string[]
}

export interface SpotifyAuthDeps {
  fetchFn?: FetchLike
  cryptoObj?: Crypto
  storage?: Storage
}

interface PendingLogin {
  verifier: string
  state: string
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Authorization Code with PKCE, entirely client-side (no backend, no client secret).
 * See https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
 */
export class SpotifyAuthClient {
  private readonly config: SpotifyAuthConfig
  private readonly fetchFn: FetchLike
  private readonly cryptoObj: Crypto
  private readonly storage: Storage
  /** Shared by all concurrent callers: Spotify rotates refresh tokens, so refreshing twice
   * with the same refresh token makes the second request fail. */
  private refreshInFlight: Promise<string> | null = null
  private readonly sessionLostListeners = new Set<() => void>()

  constructor(config: SpotifyAuthConfig, deps: SpotifyAuthDeps = {}) {
    this.config = config
    this.fetchFn = deps.fetchFn ?? globalThis.fetch.bind(globalThis)
    this.cryptoObj = deps.cryptoObj ?? globalThis.crypto
    this.storage = deps.storage ?? window.localStorage
  }

  /** Builds the /authorize redirect URL and stashes the PKCE verifier for the callback step. */
  async buildAuthorizeUrl(): Promise<string> {
    const verifier = this.generateCodeVerifier()
    const challenge = await this.generateCodeChallenge(verifier)
    const state = base64UrlEncode(this.cryptoObj.getRandomValues(new Uint8Array(16)))

    const pending: PendingLogin = { verifier, state }
    this.storage.setItem(PENDING_LOGIN_STORAGE_KEY, JSON.stringify(pending))

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: this.config.scopes.join(' '),
      code_challenge_method: 'S256',
      code_challenge: challenge,
      state,
    })
    return `${AUTH_BASE}/authorize?${params.toString()}`
  }

  /** Call from the /callback route with the full redirected URL (including query string). */
  async handleRedirectCallback(callbackUrl: string): Promise<void> {
    const url = new URL(callbackUrl)
    const authError = url.searchParams.get('error')
    if (authError) {
      throw new Error(`Spotify-Anmeldung abgelehnt: ${authError}`)
    }

    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state')
    if (!code) {
      throw new Error('Spotify-Callback enthält keinen Autorisierungscode')
    }

    const pendingRaw = this.storage.getItem(PENDING_LOGIN_STORAGE_KEY)
    if (!pendingRaw) {
      throw new Error('Kein laufender Spotify-Login in diesem Browser gefunden')
    }
    const pending = JSON.parse(pendingRaw) as PendingLogin
    if (pending.state !== state) {
      throw new Error('Spotify-Login state stimmt nicht überein — bitte erneut versuchen')
    }

    const token = await this.exchangeCodeForToken(code, pending.verifier)
    this.storeToken(token)
    this.storage.removeItem(PENDING_LOGIN_STORAGE_KEY)
  }

  isAuthenticated(): boolean {
    return this.loadStoredToken() !== null
  }

  logout(): void {
    this.storage.removeItem(TOKEN_STORAGE_KEY)
  }

  /** Notified when the stored login became unusable (refresh token rejected) and was cleared. */
  onSessionLost(listener: () => void): () => void {
    this.sessionLostListeners.add(listener)
    return () => this.sessionLostListeners.delete(listener)
  }

  /**
   * Returns a valid access token, refreshing first if it's close to expiring
   * (or when `forceRefresh` is set, e.g. after the API answered 401).
   */
  async getAccessToken(options: AccessTokenOptions = {}): Promise<string> {
    const stored = this.loadStoredToken()
    if (!stored) {
      throw new MusicProviderError('Nicht bei Spotify angemeldet', 'AUTH_REQUIRED')
    }
    if (!options.forceRefresh && Date.now() < stored.expiresAt - REFRESH_MARGIN_MS) {
      return stored.accessToken
    }
    this.refreshInFlight ??= this.refresh(stored).finally(() => {
      this.refreshInFlight = null
    })
    return this.refreshInFlight
  }

  private async refresh(stored: StoredSpotifyToken): Promise<string> {
    if (!stored.refreshToken) {
      this.clearLostSession()
      throw new MusicProviderError('Spotify-Sitzung abgelaufen', 'AUTH_REQUIRED')
    }

    let response: Response
    try {
      response = await this.fetchFn(`${AUTH_BASE}/api/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: stored.refreshToken,
          client_id: this.config.clientId,
        }),
      })
    } catch {
      // Network hiccup: keep the login, the caller may retry later.
      throw new MusicProviderError('Spotify nicht erreichbar', 'PLAYBACK_FAILED')
    }

    if (response.ok) {
      const token = (await response.json()) as SpotifyTokenResponse
      this.storeToken(token)
      return token.access_token
    }

    // Another tab may have rotated the refresh token in the meantime — use its result.
    const current = this.loadStoredToken()
    if (
      current &&
      current.refreshToken !== stored.refreshToken &&
      Date.now() < current.expiresAt - REFRESH_MARGIN_MS
    ) {
      return current.accessToken
    }

    if (response.status === 400 || response.status === 401) {
      // invalid_grant: refresh token revoked/expired — only a new login helps.
      this.clearLostSession()
      throw new MusicProviderError('Spotify-Sitzung abgelaufen', 'AUTH_REQUIRED')
    }
    throw new MusicProviderError(
      `Spotify-Token-Erneuerung fehlgeschlagen (HTTP ${response.status})`,
      'PLAYBACK_FAILED',
    )
  }

  private clearLostSession(): void {
    this.storage.removeItem(TOKEN_STORAGE_KEY)
    for (const listener of this.sessionLostListeners) listener()
  }

  private generateCodeVerifier(): string {
    const bytes = this.cryptoObj.getRandomValues(new Uint8Array(64))
    return base64UrlEncode(bytes).slice(0, 128)
  }

  private async generateCodeChallenge(verifier: string): Promise<string> {
    const data = new TextEncoder().encode(verifier)
    const digest = await this.cryptoObj.subtle.digest('SHA-256', data)
    return base64UrlEncode(new Uint8Array(digest))
  }

  private async exchangeCodeForToken(
    code: string,
    verifier: string,
  ): Promise<SpotifyTokenResponse> {
    return this.postToken(
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.config.redirectUri,
        client_id: this.config.clientId,
        code_verifier: verifier,
      }),
    )
  }

  private async postToken(body: URLSearchParams): Promise<SpotifyTokenResponse> {
    const response = await this.fetchFn(`${AUTH_BASE}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    if (!response.ok) {
      throw new Error(`Spotify-Token-Anfrage fehlgeschlagen (HTTP ${response.status})`)
    }
    return (await response.json()) as SpotifyTokenResponse
  }

  private storeToken(response: SpotifyTokenResponse): void {
    const existing = this.loadStoredToken()
    const stored: StoredSpotifyToken = {
      accessToken: response.access_token,
      refreshToken: response.refresh_token ?? existing?.refreshToken ?? '',
      expiresAt: Date.now() + response.expires_in * 1000,
    }
    this.storage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(stored))
  }

  private loadStoredToken(): StoredSpotifyToken | null {
    const raw = this.storage.getItem(TOKEN_STORAGE_KEY)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Partial<StoredSpotifyToken> | null
      if (
        !parsed ||
        typeof parsed.accessToken !== 'string' ||
        typeof parsed.expiresAt !== 'number'
      ) {
        return null
      }
      return {
        accessToken: parsed.accessToken,
        refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : '',
        expiresAt: parsed.expiresAt,
      }
    } catch {
      return null
    }
  }
}
