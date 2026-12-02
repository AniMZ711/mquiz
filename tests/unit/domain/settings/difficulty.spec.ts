import { describe, expect, it } from 'vitest'
import {
  DIFFICULTIES,
  DIFFICULTY_CLIP_DURATION_MS,
  DIFFICULTY_LABELS,
  isDifficulty,
} from '@/domain/settings/difficulty'

describe('difficulty', () => {
  it('defines a clip duration and label for every difficulty', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CLIP_DURATION_MS[difficulty]).toBeGreaterThan(0)
      expect(DIFFICULTY_LABELS[difficulty]).toBeTruthy()
    }
  })

  it('orders clip durations from easiest (longest) to hardest (shortest)', () => {
    expect(DIFFICULTY_CLIP_DURATION_MS.easy).toBeGreaterThan(DIFFICULTY_CLIP_DURATION_MS.medium)
    expect(DIFFICULTY_CLIP_DURATION_MS.medium).toBeGreaterThan(DIFFICULTY_CLIP_DURATION_MS.hard)
  })

  describe('isDifficulty', () => {
    it('accepts known difficulties', () => {
      expect(isDifficulty('easy')).toBe(true)
      expect(isDifficulty('medium')).toBe(true)
      expect(isDifficulty('hard')).toBe(true)
    })

    it('rejects unknown values', () => {
      expect(isDifficulty('expert')).toBe(false)
      expect(isDifficulty('')).toBe(false)
    })
  })
})
