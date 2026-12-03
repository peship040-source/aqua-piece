import { expect, it } from 'vitest'
import { oceanEnvironmentAt } from './oceanEnvironment'

const at = (hour: number, minute = 0, second = 0) =>
  oceanEnvironmentAt(new Date(2026, 11, 2, hour, minute, second))

it('treats midnight as a continuous part of the local night', () => {
  expect(at(23, 59)).toEqual(at(0))
  expect(at(0)).toEqual(at(5, 59))
  expect(at(0).rayStrength).toBeLessThan(at(12).rayStrength)
  expect(at(0).brightness).toBeLessThan(at(12).brightness)
  expect(at(0).snowVisibility).toBeLessThan(at(12).snowVisibility)
})

it.each([6, 10, 17, 20])('interpolates water and light across the %i:00 boundary', hour => {
  const previous = at(hour - 1, 59)
  const next = at(hour, 20)
  expect(at(hour)).toEqual(previous)
  expect(at(hour, 21)).toEqual(next)
  const halfway = at(hour, 10)
  expect(halfway.surface).toEqual(previous.surface.map((channel, i) => (channel + next.surface[i]) / 2))
  for (const parameter of ['rayStrength', 'rayAngle', 'snowVisibility', 'brightness'] as const) {
    expect(next[parameter]).not.toBe(previous[parameter])
    expect(halfway[parameter]).toBeCloseTo((previous[parameter] + next[parameter]) / 2)
  }
  expect(at(hour, 9, 59)).not.toEqual(halfway)
  expect(at(hour, 11)).not.toEqual(halfway)
})
