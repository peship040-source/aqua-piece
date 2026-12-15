import { expect, it } from 'vitest'
import { OceanPlayback } from './oceanPlayback'
import { oceanSwimPose } from './oceanSwim'

it('interpolates a fish reversing during a dash across multiple frames', () => {
  const clock = new OceanPlayback()
  clock.elapsed = 7100
  clock.tap('tropical-fish')
  const facing = Array.from({ length: 26 }, () => {
    const pose = clock.pose('tropical-fish', Infinity, false)
    clock.elapsed += 16
    return pose.facing
  })
  expect(facing[0]).toBe(1)
  expect(facing.at(-1)).toBe(-1)
  expect(facing.filter(value => Math.abs(value) < 1).length).toBeGreaterThanOrEqual(7)
  for (let i = 1; i < facing.length; i++) {
    expect(Math.abs(facing[i] - facing[i - 1])).toBeLessThan(.27)
  }
})

it('skips facing interpolation when motion is reduced', () => {
  const clock = new OceanPlayback()
  clock.elapsed = 7460
  clock.pose('tropical-fish', Infinity, false)
  clock.elapsed += 20
  expect(clock.pose('tropical-fish', Infinity, true).facing).toBe(-1)
})

it.each(['tropical-fish', 'jellyfish', 'seahorse', 'sea-turtle'] as const)(
  'restores %s to normal swimming even when the clock stops during storage', id => {
    const clock = new OceanPlayback()
    clock.tap(id)
    clock.elapsed = 250
    const normal = oceanSwimPose(id, clock.elapsed)
    expect(clock.pose(id, Infinity, false)).not.toEqual(normal)
    clock.resetSwimmer(id)
    expect(clock.pose(id, Infinity, false)).toEqual(normal)
    clock.elapsed += 16
    clock.tap(id)
    clock.elapsed += 200
    expect(clock.pose(id, Infinity, false)).not.toEqual(oceanSwimPose(id, clock.elapsed))
  },
)

it('drops the partially flipped pose without cancelling another swimmer’s tap', () => {
  const clock = new OceanPlayback()
  clock.elapsed = 7100
  clock.tap('tropical-fish')
  clock.tap('jellyfish')
  for (; clock.elapsed < 7340; clock.elapsed += 16) clock.pose('tropical-fish', Infinity, false)
  expect(Math.abs(clock.pose('tropical-fish', Infinity, false).facing)).toBeLessThan(1)
  clock.resetSwimmer('tropical-fish')
  expect(clock.pose('tropical-fish', Infinity, false)).toEqual(oceanSwimPose('tropical-fish', clock.elapsed))
  expect(clock.pose('jellyfish', Infinity, false).brightness).toBeGreaterThan(1)
})

it('skips the rest of a stored turtle’s circle and allows the next circle', () => {
  const clock = new OceanPlayback()
  clock.elapsed = 22000
  expect(clock.pose('sea-turtle', Infinity, false).rotation).toBeDefined()
  clock.resetSwimmer('sea-turtle')
  clock.elapsed += 500
  expect(clock.pose('sea-turtle', Infinity, false)).toEqual(oceanSwimPose('sea-turtle', clock.elapsed))
  clock.elapsed += 240000
  expect(clock.pose('sea-turtle', Infinity, false).rotation).toBeDefined()
})

it('smooths both transitions when a tap interrupts a fish facing the food', () => {
  const clock = new OceanPlayback()
  clock.elapsed = 10000
  const pose = () => clock.pose('tropical-fish', clock.elapsed - 7000, false)
  expect(pose().facing).toBe(1)
  clock.tap('tropical-fish')
  clock.elapsed += 16
  expect(pose().facing).toBeCloseTo(1 - 2 * 16 / 120)
  clock.elapsed += 120
  expect(pose().facing).toBe(-1)
  clock.elapsed = 10784
  expect(pose().facing).toBe(-1)
  clock.elapsed += 16
  expect(pose().facing).toBeCloseTo(-1 + 2 * 16 / 120)
  clock.elapsed += 120
  expect(pose().facing).toBe(1)
})
