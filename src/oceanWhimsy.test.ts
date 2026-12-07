import { describe, expect, it } from 'vitest'
import { oceanFeedingPose, oceanSwimmerPose } from './oceanFeeding'
import { oceanSwimPose, oceanTapDuration, startOceanTurtleTurn, type OceanSwimmer } from './oceanSwim'
import { oceanWhimsyOffset } from './oceanWhimsy'

const windows = [
  { id: 'sea-turtle', start: 20_000, duration: 8000 },
  { id: 'tropical-fish', start: 80_000, duration: 3000 },
  { id: 'seahorse', start: 140_000, duration: 6000 },
  { id: 'jellyfish', start: 200_000, duration: 7000 },
] satisfies { id: OceanSwimmer; start: number; duration: number }[]

const neutral = { x: 0, y: 0, rotation: 0, scale: 0 }

describe('ocean whimsy', () => {
  it('assigns one deterministic species per minute and repeats every four minutes', () => {
    for (const cycle of [0, 240_000]) {
      for (const { id, start, duration } of windows) {
        for (const elapsed of [start - 1, start + duration / 2, start + duration, start + 30_000]) {
          const active = windows.filter(({ id }) => oceanWhimsyOffset(id, cycle + elapsed) !== undefined)
          expect(active.map(({ id }) => id)).toEqual(elapsed === start + duration / 2 ? [id] : [])
        }
        const midpoint = start + duration / 2
        expect(oceanWhimsyOffset(id, cycle + midpoint)).toEqual(oceanWhimsyOffset(id, midpoint))
      }
    }
    expect(oceanWhimsyOffset('sea-turtle', -1)).toBeUndefined()
  })

  it.each(windows)('joins the usual pose continuously for $id', ({ id, start, duration }) => {
    const end = start + duration
    expect(oceanWhimsyOffset(id, start)).toEqual(neutral)
    expect(oceanWhimsyOffset(id, end)).toBeUndefined()
    for (const time of [start, end]) {
      expect(oceanSwimmerPose(id, time, Infinity, Infinity)).toEqual(oceanSwimPose(id, time))
      const before = oceanSwimmerPose(id, time - 1, Infinity, Infinity)
      const after = oceanSwimmerPose(id, time + 1, Infinity, Infinity)
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(.001)
      expect(after.scale - before.scale).toBeCloseTo(0, 5)
    }
  })

  it('turns the turtle through a full loop', () => {
    const at = (time: number) => oceanWhimsyOffset('sea-turtle', 20_000 + time)!
    expect(at(2000).x).toBeGreaterThan(.02)
    expect(at(4000).y).toBeGreaterThan(.04)
    expect(at(6000).x).toBeLessThan(-.02)
    expect(at(2000).rotation).toBeGreaterThan(0)
    expect(at(4000).rotation).toBe(180)
    expect(at(6000).rotation).toBeGreaterThan(270)
    expect(at(7999).rotation).toBeCloseTo(360, 3)
  })

  it('makes the fish trace a small figure eight', () => {
    const at = (time: number) => oceanWhimsyOffset('tropical-fish', 80_000 + time)!
    expect(at(187.5).x).toBeGreaterThan(0)
    expect(at(187.5).y).toBeGreaterThan(0)
    expect(at(562.5).y).toBeLessThan(0)
    expect(at(750).x).toBeCloseTo(0)
    expect(at(1125).x).toBeLessThan(-.02)
  })

  it('rolls the seahorse once in place', () => {
    const at = (time: number) => oceanWhimsyOffset('seahorse', 140_000 + time)!
    expect(at(3000)).toEqual({ ...neutral, rotation: 180 })
    expect(at(5999).rotation).toBeCloseTo(360, 3)
  })

  it('grows and shrinks the jellyfish around its usual position', () => {
    const at = (time: number) => oceanWhimsyOffset('jellyfish', 200_000 + time)!
    expect(at(3500)).toEqual({ ...neutral, scale: .24 })
    expect(at(1750).scale).toBeLessThan(at(3500).scale)
    expect(at(5250).scale).toBeCloseTo(at(1750).scale)
    expect(at(6999).scale).toBeCloseTo(0, 5)
  })

  it.each(windows)('yields to feeding for $id from drop to dispersal', ({ id, start, duration }) => {
    const time = start + duration * .375
    const normal = oceanSwimPose(id, time)
    expect(oceanSwimmerPose(id, time, Infinity, Infinity)).not.toEqual(normal)
    for (const feeding of [0, 800, 3600, 6999]) {
      expect(oceanSwimmerPose(id, time, feeding, Infinity)).toEqual(oceanFeedingPose(id, normal, feeding))
    }
  })

  it.each(windows)('yields to tap reactions for $id', ({ id, start, duration }) => {
    const time = start + duration * .375
    const sinceTap = oceanTapDuration[id] / 3
    const turn = id === 'sea-turtle' ? startOceanTurtleTurn(time - sinceTap) : undefined
    if (id === 'sea-turtle') expect(turn).toBeDefined()
    const tapClock = turn ? Infinity : sinceTap
    expect(oceanSwimmerPose(id, time, Infinity, tapClock, turn)).toEqual(oceanSwimPose(id, time, tapClock, turn))
  })

  it.each(windows)('omits the special pose for $id with reduced motion', ({ id, start, duration }) => {
    const time = start + duration * .375
    expect(oceanSwimmerPose(id, time, Infinity, Infinity, undefined, true)).toEqual(oceanSwimPose(id, time))
  })
})

it.each(windows)('cuts off the current $id window after a tap and allows its next window', ({ id, start, duration }) => {
  const playback = {}
  const before = start + duration / 8
  const interrupted = start + duration / 4
  const after = interrupted + oceanTapDuration[id]
  const pose = (time: number, sinceTap = Infinity, turn?: ReturnType<typeof startOceanTurtleTurn>) =>
    oceanSwimmerPose(id, time, Infinity, sinceTap, turn, false, playback)
  expect(pose(before)).not.toEqual(oceanSwimPose(id, before))
  const turn = id === 'sea-turtle' ? startOceanTurtleTurn(interrupted) : undefined
  pose(interrupted, turn ? Infinity : 0, turn)
  expect(after).toBeLessThan(start + duration)
  expect(pose(after, Infinity, turn)).toEqual(oceanSwimPose(id, after, Infinity, turn))
  expect(pose(240_000 + before)).not.toEqual(oceanSwimPose(id, 240_000 + before))
})

it('does not resume a window when feeding ends partway through it', () => {
  const playback = {}
  const id = 'sea-turtle'
  const before = 21_000
  const after = 24_000
  expect(oceanSwimmerPose(id, before, Infinity, Infinity, undefined, false, playback))
    .not.toEqual(oceanSwimPose(id, before))
  oceanSwimmerPose(id, 22_000, 6000, Infinity, undefined, false, playback)
  expect(oceanSwimmerPose(id, after, Infinity, Infinity, undefined, false, playback))
    .toEqual(oceanSwimPose(id, after))
})
