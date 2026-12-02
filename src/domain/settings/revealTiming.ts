export type RevealTiming = 'anytime' | 'end-only'

export const REVEAL_TIMINGS: readonly RevealTiming[] = ['anytime', 'end-only']

export const REVEAL_TIMING_LABELS: Record<RevealTiming, string> = {
  anytime: 'Jederzeit aufdecken',
  'end-only': 'Erst am Ende aufdecken',
}

export const REVEAL_TIMING_DESCRIPTIONS: Record<RevealTiming, string> = {
  anytime: 'Host kann jederzeit stoppen, die Liste zeigen und dann weiterspielen.',
  'end-only':
    'Alle Songs werden ohne Unterbrechung durchgespielt. Zettel werden offline beim Schiedsrichter abgegeben, geprüft wird erst nach der letzten Runde anhand der vollständigen Liste.',
}

export function isRevealTiming(value: string): value is RevealTiming {
  return (REVEAL_TIMINGS as readonly string[]).includes(value)
}
