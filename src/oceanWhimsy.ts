import type { OceanSwimmer } from './oceanSwim'

const cycleMs = 60_000
const startMs = 20_000
const turns = [
  { id: 'sea-turtle', duration: 8000 },
  { id: 'tropical-fish', duration: 3000 },
  { id: 'seahorse', duration: 6000 },
  { id: 'jellyfish', duration: 7000 },
] as const

type WhimsyOffset = { x: number; y: number; rotation: number; scale: number }
export type OceanWhimsyPlayback = { interruptedWindow?: number }

export function oceanWhimsyOffset(
  id: OceanSwimmer, elapsedMs: number, playback?: OceanWhimsyPlayback, interrupted = false,
): WhimsyOffset | undefined {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return
  const cycle = Math.floor(elapsedMs / cycleMs)
  const turn = turns[cycle % turns.length]
  const eventMs = elapsedMs % cycleMs - startMs
  if (id !== turn.id || eventMs < 0 || eventMs >= turn.duration) return
  if (interrupted && playback) playback.interruptedWindow = cycle
  if (interrupted || playback?.interruptedWindow === cycle) return

  const progress = eventMs / turn.duration
  const eased = progress * progress * (3 - 2 * progress)
  const angle = 2 * Math.PI * eased
  const pulse = Math.sin(Math.PI * progress) ** 2
  // Rotation is in degrees. At the end of a full turn, 360° is visually 0°.
  switch (id) {
    case 'sea-turtle':
      return { x: .056 * Math.sin(angle), y: .026 * (1 - Math.cos(angle)), rotation: 360 * eased, scale: 0 }
    case 'tropical-fish':
      return { x: .042 * pulse * Math.sin(4 * Math.PI * progress),
        y: .026 * pulse * Math.sin(8 * Math.PI * progress), rotation: 0, scale: 0 }
    case 'seahorse':
      return { x: 0, y: 0, rotation: 360 * eased, scale: 0 }
    case 'jellyfish':
      return { x: 0, y: 0, rotation: 0, scale: .24 * pulse }
  }
}
