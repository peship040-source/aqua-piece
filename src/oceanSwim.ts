const paths = {
  'tropical-fish': { x: [.50, .31, 19, -.9], y: [.43, .095, 11, -.35] },
  'sea-turtle': { x: [.50, .29, 38, 2.4], y: [.31, .105, 24, 3.3] },
  jellyfish: { x: [.29, .055, 31, 3.6], y: [.46, .21, 15, 2.1] },
  seahorse: { x: [.65, .075, 23, 4.7], y: [.76, .055, 17, .1] },
} satisfies Record<string, { x: Oscillation; y: Oscillation }>

type Oscillation = [center: number, amplitude: number, periodSeconds: number, phaseRadians: number]
export type OceanSwimmer = keyof typeof paths

export function isOceanSwimmer(id: string): id is OceanSwimmer {
  return Object.hasOwn(paths, id)
}

export function oceanSwim(id: OceanSwimmer, elapsedMs: number): { x: number; y: number; flip: boolean } {
  const { x, y } = paths[id]
  const [centerX, amplitudeX, periodX, phaseX] = x
  const [centerY, amplitudeY, periodY, phaseY] = y
  const angleX = phaseX + 2 * Math.PI * (elapsedMs / 1000 / periodX)
  const angleY = phaseY + 2 * Math.PI * (elapsedMs / 1000 / periodY)
  return {
    x: centerX + amplitudeX * Math.sin(angleX),
    y: centerY + amplitudeY * Math.sin(angleY),
    flip: Math.cos(angleX) < 0, // The horizontal derivative is negative when heading left.
  }
}

export const oceanTapDuration: Readonly<Record<OceanSwimmer, number>> = {
  'tropical-fish': 800,
  'sea-turtle': 1400,
  jellyfish: 1000,
  seahorse: 1000,
}

type ReactionPose = {
  x: number
  y: number
  facing: number
  scale: number
  brightness: number
}

type OceanTurtleTurn = {
  startedAt: number
  pathTimeAtTap: number
  direction: 1 | -1
}

const minTurtleSwimAfterTurnMs = 4000

export function startOceanTurtleTurn(elapsedMs: number, previous?: OceanTurtleTurn): OceanTurtleTurn | undefined {
  const sinceEnd = previous ? elapsedMs - previous.startedAt - oceanTapDuration['sea-turtle'] : 0
  if (sinceEnd < 0) return previous

  const direction = previous?.direction === 1 ? -1 : 1
  const pathTimeAtTap = previous ? previous.pathTimeAtTap + direction * sinceEnd : elapsedMs

  // The turn ends at the tap's path time. Reversing then retraces the path to the last horizontal edge.
  const [, , periodX, phaseX] = paths['sea-turtle'].x
  const periodMs = periodX * 1000
  const halfPeriodMs = periodMs / 2
  const edgeTime = (Math.PI / 2 - phaseX) / (2 * Math.PI) * periodMs
  const timeFromEdge = direction * (pathTimeAtTap - edgeTime)
  const swimAfterTurnMs = timeFromEdge - Math.floor(timeFromEdge / halfPeriodMs) * halfPeriodMs
  if (swimAfterTurnMs < minTurtleSwimAfterTurnMs) return previous

  return { startedAt: elapsedMs, pathTimeAtTap, direction }
}

function turtleTurnPose(elapsedMs: number, turn: OceanTurtleTurn): ReactionPose {
  const duration = oceanTapDuration['sea-turtle']
  const sinceTap = elapsedMs - turn.startedAt
  const { pathTimeAtTap, direction } = turn

  if (sinceTap >= duration) {
    const pathTime = pathTimeAtTap - direction * (sinceTap - duration)
    const { x, y, flip } = oceanSwim('sea-turtle', pathTime)
    return { x, y, facing: flip ? direction : -direction, scale: 1, brightness: 1 }
  }

  // The path clock slows from full speed to zero, then accelerates in reverse.
  const angle = Math.PI * sinceTap / duration
  const pathTime = pathTimeAtTap + direction * duration / Math.PI * Math.sin(angle)
  const { x, y } = oceanSwim('sea-turtle', pathTime)
  const { flip } = oceanSwim('sea-turtle', pathTimeAtTap)
  const facing = (flip ? -direction : direction) * Math.cos(angle)
  return { x, y, facing, scale: 1, brightness: 1 }
}

export function oceanSwimPose(
  id: OceanSwimmer, elapsedMs: number, sinceTapMs = Infinity, turtleTurn?: OceanTurtleTurn,
): ReactionPose {
  if (id === 'sea-turtle') {
    if (turtleTurn) return turtleTurnPose(elapsedMs, turtleTurn)
    if (Number.isFinite(sinceTapMs) && sinceTapMs >= 0) {
      const turn = startOceanTurtleTurn(elapsedMs - sinceTapMs)
      if (turn) return turtleTurnPose(elapsedMs, turn)
    }
  }

  const duration = oceanTapDuration[id]
  const progress = sinceTapMs / duration
  const normal = oceanSwim(id, elapsedMs)
  const pose = { x: normal.x, y: normal.y, facing: normal.flip ? -1 : 1, scale: 1, brightness: 1 }
  if (progress <= 0 || progress >= 1) return pose

  switch (id) {
    case 'tropical-fish': {
      // Advance the path clock, then let the normal clock catch up smoothly.
      const lead = duration * 10 * progress ** 2 * (1 - progress) ** 4
      const dash = oceanSwim(id, elapsedMs + lead)
      return { ...pose, x: dash.x, y: dash.y, facing: dash.flip ? -1 : 1 }
    }
    case 'sea-turtle':
      return pose
    case 'jellyfish': {
      const pulse = Math.sin(Math.PI * progress) ** 2
      return { ...pose, scale: 1 + .14 * pulse, brightness: 1 + .28 * pulse }
    }
    case 'seahorse': {
      const hop = Math.sin(3 * Math.PI * progress) ** 2 * (1 - .45 * progress)
      return { ...pose, y: pose.y - .018 * hop }
    }
  }
}
