import { describe, expect, it } from 'vitest'
import { oceanSwim, type OceanSwimmer } from './oceanSwim'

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
