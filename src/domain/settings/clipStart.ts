/** Where in a track each round's clip starts. */
export type ClipStart = 'random' | 'beginning'

export const CLIP_STARTS: readonly ClipStart[] = ['random', 'beginning']

export const DEFAULT_CLIP_START: ClipStart = 'random'

export const CLIP_START_LABELS: Record<ClipStart, string> = {
  random: 'Zufällige Stelle',
  beginning: 'Von vorne',
}

export const CLIP_START_DESCRIPTIONS: Record<ClipStart, string> = {
  random: 'Jeder Clip startet an einer zufälligen Stelle im Song — schwieriger.',
  beginning: 'Jeder Clip startet am Anfang des Songs — Intros erkennen.',
}

export function isClipStart(value: string): value is ClipStart {
  return (CLIP_STARTS as readonly string[]).includes(value)
}
