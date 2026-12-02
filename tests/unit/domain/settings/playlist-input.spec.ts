import { describe, expect, it } from 'vitest'
import { parsePlaylistReference, PlaylistInputError } from '@/domain/settings/playlist-input'

describe('parsePlaylistReference', () => {
  it('extracts the id from a share URL', () => {
    expect(
      parsePlaylistReference('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc'),
    ).toBe('37i9dQZF1DXcBWIGoYBM5M')
  })

  it('extracts the id from an intl-prefixed share URL', () => {
    expect(
      parsePlaylistReference('https://open.spotify.com/intl-de/playlist/37i9dQZF1DXcBWIGoYBM5M'),
    ).toBe('37i9dQZF1DXcBWIGoYBM5M')
  })

  it('extracts the id from a spotify: URI', () => {
    expect(parsePlaylistReference('spotify:playlist:37i9dQZF1DXcBWIGoYBM5M')).toBe(
      '37i9dQZF1DXcBWIGoYBM5M',
    )
  })

  it('accepts a bare id', () => {
    expect(parsePlaylistReference('37i9dQZF1DXcBWIGoYBM5M')).toBe('37i9dQZF1DXcBWIGoYBM5M')
  })

  it('trims surrounding whitespace', () => {
    expect(parsePlaylistReference('  37i9dQZF1DXcBWIGoYBM5M  ')).toBe('37i9dQZF1DXcBWIGoYBM5M')
  })

  it('rejects an empty value', () => {
    expect(() => parsePlaylistReference('   ')).toThrow(PlaylistInputError)
  })

  it('rejects an unrecognizable value', () => {
    expect(() => parsePlaylistReference('not a playlist')).toThrow(PlaylistInputError)
  })
})
