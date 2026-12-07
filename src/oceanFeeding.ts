import { oceanSwimPose, oceanTapDuration, type OceanSwimmer, type startOceanTurtleTurn } from './oceanSwim'
import { oceanWhimsyOffset, type OceanWhimsyPlayback } from './oceanWhimsy'

const phases = [
  { name: 'DROP', endsAt: 800 },
  { name: 'APPROACH', endsAt: 3000 },
  { name: 'FEED', endsAt: 5200 },
  { name: 'DISPERSE', endsAt: 7000 },
] as const
const [drop, approach, feed, disperse] = phases
export const oceanFeedingDuration = disperse.endsAt
export const oceanReducedFeedingDuration = 1100

const foodX = .5
const foodStartY = .16
const foodY = .36

const approaches = {
  'tropical-fish': { delay: 0, duration: 2200, reach: 1, x: -.043, y: .018 },
  seahorse: { delay: 180, duration: 3900, reach: .76, x: .04, y: .055 },
  'sea-turtle': { delay: 850, duration: 5100, reach: .65, x: .07, y: -.02 },
} as const

type SwimPose = ReturnType<typeof oceanSwimPose>

function smoothProgress(value: number) {
  const fraction = Math.max(0, Math.min(1, value))
  return fraction * fraction * (3 - 2 * fraction)
}

function mix(from: number, to: number, weight: number) {
  return from + (to - from) * weight
}

export function oceanFoodAt(elapsedMs: number, reducedMotion = false) {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return
  if (reducedMotion) {
    if (elapsedMs >= oceanReducedFeedingDuration) return
    return { phase: 'FEED' as const, x: foodX, y: foodY, opacity: .92 }
  }

  const phase = phases.find(({ endsAt }) => elapsedMs < endsAt)?.name
  if (!phase) return
  const fall = smoothProgress(elapsedMs / drop.endsAt)
  const eaten = smoothProgress((elapsedMs - approach.endsAt) / (feed.endsAt - approach.endsAt))
  const fade = smoothProgress((elapsedMs - feed.endsAt) / (disperse.endsAt - feed.endsAt))
  return { phase, x: foodX, y: mix(foodStartY, foodY, fall), opacity: mix(.92, .62, eaten) * (1 - fade) }
}

export function oceanFeedingPose(id: OceanSwimmer, normal: SwimPose, elapsedMs: number): SwimPose {
  const gatheringOrDispersing = elapsedMs >= drop.endsAt && elapsedMs < oceanFeedingDuration
  if (id === 'jellyfish' || !gatheringOrDispersing) return normal
  const { delay, duration, reach, x, y } = approaches[id]
  const approachTime = Math.min(elapsedMs, feed.endsAt) - drop.endsAt - delay
  const gather = smoothProgress(approachTime / duration) * reach
  const release = smoothProgress((elapsedMs - feed.endsAt) / (disperse.endsAt - feed.endsAt))
  const weight = gather * (1 - release)
  if (weight === 0) return normal

  const nibbleTime = Math.max(0, Math.min(elapsedMs, feed.endsAt) - approach.endsAt)
  const nibble = id === 'tropical-fish' ? smoothProgress(nibbleTime / 300) : 0
  const angle = 2 * Math.PI * nibbleTime / 620
  return {
    ...normal,
    x: mix(normal.x, foodX + x + nibble * .012 * Math.sin(angle), weight),
    y: mix(normal.y, foodY + y + nibble * .007 * Math.sin(2 * angle), weight),
    facing: mix(normal.facing, -Math.sign(x), smoothProgress(weight / .25)),
  }
}

export function oceanSwimmerPose(
  id: OceanSwimmer, swimElapsedMs: number, feedingElapsedMs: number,
  sinceTapMs: number, turtleTurn?: ReturnType<typeof startOceanTurtleTurn>, reducedMotion = false,
  whimsyPlayback?: OceanWhimsyPlayback,
): SwimPose & { rotation?: number } {
  const swim = oceanSwimPose(id, swimElapsedMs, sinceTapMs, turtleTurn)
  const reacting = sinceTapMs < oceanTapDuration[id]
  const turning = id === 'sea-turtle' && turtleTurn
    && swimElapsedMs - turtleTurn.startedAt < oceanTapDuration[id]
  // The turtle's turn already follows a continuous path, including after the turn ends.
  const normal = reacting ? oceanSwimPose(id, swimElapsedMs, Infinity, turtleTurn) : swim
  const feeding = oceanFeedingPose(id, normal, feedingElapsedMs)
  const feedingActive = feedingElapsedMs >= 0 && feedingElapsedMs < oceanFeedingDuration
  const offset = oceanWhimsyOffset(id, swimElapsedMs, whimsyPlayback, reacting || !!turning || feedingActive)
  if (!reacting && !turning) {
    if (reducedMotion || !offset) return feeding
    return {
      ...feeding,
      x: feeding.x + offset.x,
      y: feeding.y + offset.y,
      scale: feeding.scale + offset.scale,
      ...(offset.rotation ? { rotation: offset.rotation } : {}),
    }
  }
  if (feeding === normal) return swim

  // Apply the dash or hop relative to the feeding position and keep the tap's visual pose.
  return {
    ...swim,
    x: feeding.x + (swim.x - normal.x),
    y: feeding.y + (swim.y - normal.y),
  }
}
