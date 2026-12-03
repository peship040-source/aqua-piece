type Color = readonly [red: number, green: number, blue: number]

type OceanEnvironment = {
  surface: Color
  water: Color
  deep: Color
  glow: Color
  rayStrength: number
  rayAngle: number
  snowVisibility: number
  brightness: number
}

const dawn: OceanEnvironment = {
  surface: [56, 133, 144], water: [37, 91, 116], deep: [22, 51, 77], glow: [255, 223, 181],
  rayStrength: .72, rayAngle: -28, snowVisibility: .84, brightness: .87,
}
const day: OceanEnvironment = {
  surface: [34, 135, 145], water: [18, 96, 118], deep: [18, 61, 88], glow: [168, 255, 247],
  rayStrength: 1, rayAngle: -14, snowVisibility: 1, brightness: 1,
}
const dusk: OceanEnvironment = {
  surface: [71, 111, 133], water: [34, 72, 102], deep: [23, 43, 72], glow: [255, 183, 140],
  rayStrength: .62, rayAngle: 24, snowVisibility: .77, brightness: .78,
}
const night: OceanEnvironment = {
  surface: [22, 64, 88], water: [13, 40, 63], deep: [10, 24, 43], glow: [138, 197, 241],
  rayStrength: .24, rayAngle: 8, snowVisibility: .6, brightness: .65,
}

const phases = [
  { minute: 20 * 60, environment: night },
  { minute: 17 * 60, environment: dusk },
  { minute: 10 * 60, environment: day },
  { minute: 6 * 60, environment: dawn },
]
const transitionMinutes = 20

export function oceanEnvironmentAt(time: Date): OceanEnvironment {
  const minutes = time.getHours() * 60 + time.getMinutes() + time.getSeconds() / 60
  const index = phases.findIndex(phase => phase.minute <= minutes)
  if (index < 0) return night
  const { minute, environment: next } = phases[index]
  const elapsed = minutes - minute
  if (elapsed >= transitionMinutes) return next
  const previous = phases[index + 1]?.environment ?? night
  if (elapsed === 0) return previous

  const progress = elapsed / transitionMinutes
  // Smoothstep keeps the rate of change continuous at each end of the transition.
  const weight = progress * progress * (3 - 2 * progress)
  const mix = (from: number, to: number) => from + (to - from) * weight
  const mixColor = (from: Color, to: Color): Color => [
    mix(from[0], to[0]), mix(from[1], to[1]), mix(from[2], to[2]),
  ]
  return {
    surface: mixColor(previous.surface, next.surface),
    water: mixColor(previous.water, next.water),
    deep: mixColor(previous.deep, next.deep),
    glow: mixColor(previous.glow, next.glow),
    rayStrength: mix(previous.rayStrength, next.rayStrength),
    rayAngle: mix(previous.rayAngle, next.rayAngle),
    snowVisibility: mix(previous.snowVisibility, next.snowVisibility),
    brightness: mix(previous.brightness, next.brightness),
  }
}
