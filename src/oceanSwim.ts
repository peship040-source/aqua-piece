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
