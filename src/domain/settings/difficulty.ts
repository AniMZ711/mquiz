export type Difficulty = 'easy' | 'medium' | 'hard'

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard']

export const DIFFICULTY_CLIP_DURATION_MS: Record<Difficulty, number> = {
  easy: 15000,
  medium: 8000,
  hard: 4000,
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Einfach',
  medium: 'Medium',
  hard: 'Schwer',
}

export function isDifficulty(value: string): value is Difficulty {
  return (DIFFICULTIES as readonly string[]).includes(value)
}
