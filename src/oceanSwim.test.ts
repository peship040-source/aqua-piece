import { describe, expect, it } from 'vitest'
import { oceanSwim, oceanSwimPose, oceanTapDuration, startOceanTurtleTurn, type OceanSwimmer } from './oceanSwim'

const swimmers: OceanSwimmer[] = ['tropical-fish', 'sea-turtle', 'jellyfish', 'seahorse']
const sampleTimes = Array.from({ length: 600 }, (_, index) => index * 200)

describe('oceanSwim', () => {
  it.each(swimmers)('%s stays inside the scene margins and is deterministic', id => {
    for (const time of sampleTimes) {
      const pose = oceanSwim(id, time)
      expect(oceanSwim(id, time)).toEqual(pose)
      expect(pose.x).toBeGreaterThanOrEqual(.18)
      expect(pose.x).toBeLessThanOrEqual(.82)
      expect(pose.y).toBeGreaterThanOrEqual(.18)
      expect(pose.y).toBeLessThanOrEqual(.82)
    }
  })

  it.each(swimmers)('%s moves continuously and faces its horizontal velocity', id => {
    const directions = new Set<boolean>()
    for (const time of sampleTimes) {
      const pose = oceanSwim(id, time)
      const before = oceanSwim(id, time - 8)
      const after = oceanSwim(id, time + 8)
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(.005)
      const horizontalDelta = after.x - before.x
      if (Math.abs(horizontalDelta) > 1e-8) {
        expect(pose.flip).toBe(horizontalDelta < 0)
        directions.add(pose.flip)
      }
    }
    expect(directions.size).toBe(2)
  })

  it('gives each species a distinct range, depth and pace', () => {
    function movement(id: OceanSwimmer) {
      const poses = sampleTimes.map(time => oceanSwim(id, time))
      const xs = poses.map(pose => pose.x)
      const ys = poses.map(pose => pose.y)
      return {
        horizontalRange: Math.max(...xs) - Math.min(...xs),
        verticalRange: Math.max(...ys) - Math.min(...ys),
        shallowest: Math.min(...ys),
        deepest: Math.max(...ys),
        maxHorizontalStep: Math.max(...xs.slice(1).map((x, index) => Math.abs(x - xs[index]))),
      }
    }

    const fish = movement('tropical-fish')
    const turtle = movement('sea-turtle')
    const jellyfish = movement('jellyfish')
    const seahorse = movement('seahorse')
    expect(fish.horizontalRange).toBeGreaterThan(.5)
    expect(fish.shallowest).toBeGreaterThan(.3)
    expect(fish.deepest).toBeLessThan(.6)
    expect(turtle.horizontalRange).toBeGreaterThan(.5)
    expect(turtle.maxHorizontalStep).toBeLessThan(fish.maxHorizontalStep * .65)
    expect(jellyfish.horizontalRange).toBeLessThan(.15)
    expect(jellyfish.verticalRange).toBeGreaterThan(jellyfish.horizontalRange * 3)
    expect(seahorse.shallowest).toBeGreaterThan(.7)
    expect(seahorse.horizontalRange).toBeLessThan(.2)
    expect(seahorse.verticalRange).toBeLessThan(.15)
  })
})

describe('oceanSwimPose', () => {
  it.each(['tropical-fish', 'jellyfish', 'seahorse'] as const)('%s blends into the original swim at both ends of the reaction', id => {
    const duration = oceanTapDuration[id]
    for (const start of sampleTimes) {
      for (const sinceTap of [-1, 0, duration, duration + 30]) {
        const elapsed = start + sinceTap
        const { x, y, flip } = oceanSwim(id, elapsed)
        expect(oceanSwimPose(id, elapsed, sinceTap)).toEqual({
          x, y, facing: flip ? -1 : 1, scale: 1, brightness: 1,
        })
      }
      for (const sinceTap of [1, duration - 1]) {
        const elapsed = start + sinceTap
        const pose = oceanSwimPose(id, elapsed, sinceTap)
        const normal = oceanSwimPose(id, elapsed)
        expect(Math.hypot(pose.x - normal.x, pose.y - normal.y)).toBeLessThan(.00001)
        expect(Math.abs(pose.scale - normal.scale)).toBeLessThan(.00001)
        expect(Math.abs(pose.brightness - normal.brightness)).toBeLessThan(.00001)
      }
    }
  })

  it.each(swimmers)('%s stays inside the scene margins and reacts deterministically', id => {
    const duration = oceanTapDuration[id]
    for (const start of sampleTimes.filter((_, index) => index % 4 === 0)) {
      for (let sinceTap = 50; sinceTap < duration; sinceTap += 50) {
        const elapsed = start + sinceTap
        const pose = oceanSwimPose(id, elapsed, sinceTap)
        expect(oceanSwimPose(id, elapsed, sinceTap)).toEqual(pose)
        expect(pose.x).toBeGreaterThanOrEqual(.18)
        expect(pose.x).toBeLessThanOrEqual(.82)
        expect(pose.y).toBeGreaterThanOrEqual(.18)
        expect(pose.y).toBeLessThanOrEqual(.82)
      }
    }
  })

  it.each([0, 12000])('dashes in the current direction with greater speed at %d ms', start => {
    const id = 'tropical-fish'
    const before = oceanSwimPose(id, start + 80, 80)
    const after = oceanSwimPose(id, start + 120, 120)
    const normalBefore = oceanSwim(id, start + 80)
    const normalAfter = oceanSwim(id, start + 120)
    expect(after.facing).toBe(normalBefore.flip ? -1 : 1)
    expect((after.x - before.x) * after.facing)
      .toBeGreaterThan(Math.abs(normalAfter.x - normalBefore.x) * 1.5)
  })

  it.each([0, 18000])('takes 1.2 to 1.6 seconds to turn the turtle in place at %d ms', start => {
    const id = 'sea-turtle'
    const normal = oceanSwimPose(id, start)
    let previousFacing = 1
    let completedAt: number | undefined
    for (let sinceTap = 0; sinceTap <= 1600; sinceTap += 16) {
      const pose = oceanSwimPose(id, start + sinceTap, sinceTap)
      const facing = pose.facing * normal.facing
      expect(facing).toBeLessThanOrEqual(previousFacing)
      expect(previousFacing - facing).toBeLessThan(.06)
      expect(Math.hypot(pose.x - normal.x, pose.y - normal.y)).toBeLessThan(.025)
      if (facing === -1) completedAt ??= sinceTap
      previousFacing = facing
    }
    expect(completedAt).toBeGreaterThanOrEqual(1200)
    expect(completedAt).toBeLessThanOrEqual(1600)
  })

  it.each([14500, 15000, 17900])('keeps the turtle on its usual swim when tapped too soon after the edge at %d ms', start => {
    const id = 'sea-turtle'
    const turn = startOceanTurtleTurn(start)
    for (let sinceTap = 0; sinceTap <= 5400; sinceTap += 100) {
      const elapsed = start + sinceTap
      const normal = oceanSwimPose(id, elapsed)
      expect(oceanSwimPose(id, elapsed, Infinity, turn)).toEqual(normal)
      expect(oceanSwimPose(id, elapsed, sinceTap)).toEqual(normal)
    }
  })

  it('keeps the current swim when a second tap comes just after the turtle reaches the edge', () => {
    const id = 'sea-turtle'
    const first = startOceanTurtleTurn(22000)
    // After the first turn, the path clock runs backward and crosses the edge at about 31.4 s.
    const nextTap = 32000
    const next = startOceanTurtleTurn(nextTap, first)
    for (const elapsed of [nextTap, nextTap + 700, nextTap + 1400, nextTap + 5400]) {
      expect(oceanSwimPose(id, elapsed, Infinity, next)).toEqual(oceanSwimPose(id, elapsed, Infinity, first))
    }
  })

  it.each([0, 22000])('keeps the turtle swimming in the reversed direction after a tap at %d ms', start => {
    const id = 'sea-turtle'
    const originalFacing = oceanSwimPose(id, start).facing
    const at = (sinceTap: number) => oceanSwimPose(id, start + sinceTap, sinceTap)
    for (let sinceTap = 1600; sinceTap < 6000; sinceTap += 100) {
      const pose = at(sinceTap)
      expect(pose.facing).toBe(-originalFacing)
      expect((at(sinceTap + 100).x - pose.x) * pose.facing).toBeGreaterThan(0)
    }
    expect(Math.abs(at(6000).x - at(1600).x) * 360).toBeGreaterThan(20)
  })

  it('keeps the turtle continuous and inside the scene through the turn and later swims', () => {
    const id = 'sea-turtle'
    const duration = oceanTapDuration[id]
    for (let start = 0; start < 38000; start += 800) {
      const at = (sinceTap: number) => oceanSwimPose(id, start + sinceTap, sinceTap)
      expect(at(0)).toEqual(oceanSwimPose(id, start))
      for (const boundary of [0, duration]) {
        const before = at(boundary - 1)
        const after = at(boundary + 1)
        expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(.0002)
      }

      let previous = at(-16)
      for (let sinceTap = 0; sinceTap <= 3200; sinceTap += 16) {
        const pose = at(sinceTap)
        expect(Math.hypot(pose.x - previous.x, pose.y - previous.y)).toBeLessThan(.001)
        previous = pose
      }

      const directions = new Set<number>()
      for (let sinceTap = 1600; sinceTap <= 40000; sinceTap += 200) {
        const pose = at(sinceTap)
        expect(pose.x).toBeGreaterThanOrEqual(.18)
        expect(pose.x).toBeLessThanOrEqual(.82)
        expect(pose.y).toBeGreaterThanOrEqual(.18)
        expect(pose.y).toBeLessThanOrEqual(.82)
        expect(pose.facing).toBe(Math.sign(at(sinceTap + 8).x - at(sinceTap - 8).x))
        directions.add(pose.facing)
      }
      expect(directions).toEqual(new Set([-1, 1]))
    }
  })

  it('keeps the active turn on rapid taps and starts the next turn from the current pose', () => {
    const id = 'sea-turtle'
    const start = 22000
    const first = startOceanTurtleTurn(start)
    expect(startOceanTurtleTurn(start + 700, first)).toEqual(first)

    const nextTap = start + 2600
    const second = startOceanTurtleTurn(nextTap, first)
    const before = oceanSwimPose(id, nextTap, Infinity, first)
    expect(oceanSwimPose(id, nextTap, Infinity, second)).toEqual(before)
    const after = oceanSwimPose(id, nextTap + 1600, Infinity, second)
    const later = oceanSwimPose(id, nextTap + 2100, Infinity, second)
    expect(after.facing).toBe(-before.facing)
    expect((later.x - after.x) * after.facing).toBeGreaterThan(0)
  })

  it('pulses the jellyfish in place along its usual path', () => {
    const { x, y, facing } = oceanSwimPose('jellyfish', 500)
    const pulse = oceanSwimPose('jellyfish', 500, 500)
    expect(pulse).toMatchObject({ x, y, facing })
    expect(pulse.scale).toBeCloseTo(1.14)
    expect(pulse.brightness).toBeCloseTo(1.28)
  })

  it('makes the seahorse hop three times with a decreasing height', () => {
    const id = 'seahorse'
    const hopAt = (progress: number) => {
      const elapsed = oceanTapDuration[id] * progress
      return oceanSwim(id, elapsed).y - oceanSwimPose(id, elapsed, elapsed).y
    }
    const [first, second, third] = [1 / 6, 1 / 2, 5 / 6].map(hopAt)
    expect(first).toBeGreaterThan(second)
    expect(second).toBeGreaterThan(third)
    expect(third).toBeGreaterThan(.01)
    expect(hopAt(1 / 3)).toBeCloseTo(0)
    expect(hopAt(2 / 3)).toBeCloseTo(0)
  })
})
