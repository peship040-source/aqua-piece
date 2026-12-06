import { describe, expect, it } from 'vitest'
import { oceanFeedingPose, oceanFoodAt, oceanSwimmerPose } from './oceanFeeding'
import { oceanSwimPose, oceanTapDuration, startOceanTurtleTurn, type OceanSwimmer } from './oceanSwim'

const swimmers: OceanSwimmer[] = ['tropical-fish', 'seahorse', 'sea-turtle', 'jellyfish']

function distanceToFood(id: OceanSwimmer, elapsed: number) {
  const food = oceanFoodAt(elapsed)!
  const pose = oceanFeedingPose(id, oceanSwimPose(id, elapsed), elapsed)
  return Math.hypot(pose.x - food.x, pose.y - food.y)
}

describe('ocean feeding', () => {
  it('advances at the phase boundaries and clears the food when finished', () => {
    expect([-1, 0, 799, 800, 2999, 3000, 5199, 5200, 6999, 7000].map(
      elapsed => oceanFoodAt(elapsed)?.phase,
    )).toEqual([undefined, 'DROP', 'DROP', 'APPROACH', 'APPROACH', 'FEED', 'FEED', 'DISPERSE', 'DISPERSE', undefined])
    expect(oceanFoodAt(800)!.y).toBeGreaterThan(oceanFoodAt(0)!.y)
    expect(oceanFoodAt(6900)!.opacity).toBeLessThan(oceanFoodAt(5200)!.opacity)
  })

  it('returns to the usual swim at the end of dispersal', () => {
    for (const id of swimmers) {
      const normal = oceanSwimPose(id, 7000)
      expect(oceanFeedingPose(id, normal, 7000)).toEqual(normal)
      const nearEnd = oceanSwimPose(id, 6999)
      const pose = oceanFeedingPose(id, nearEnd, 6999)
      expect(Math.hypot(pose.x - nearEnd.x, pose.y - nearEnd.y)).toBeLessThan(.0001)
    }
  })

  it('brings the fish closer during approach and lets it nibble near the food', () => {
    expect(distanceToFood('tropical-fish', 2700)).toBeLessThan(distanceToFood('tropical-fish', 900))
    const normal = oceanSwimPose('tropical-fish', 3300)
    const first = oceanFeedingPose('tropical-fish', normal, 3300)
    const next = oceanFeedingPose('tropical-fish', normal, 3450)
    expect(distanceToFood('tropical-fish', 3300)).toBeLessThan(.07)
    expect(Math.hypot(next.x - first.x, next.y - first.y)).toBeGreaterThan(.002)
    expect(Math.hypot(next.x - first.x, next.y - first.y)).toBeLessThan(.035)
  })

  it('keeps the jellyfish on its usual swim throughout the event', () => {
    for (const elapsed of [0, 800, 1900, 3300, 5600, 6999, 7000]) {
      const normal = oceanSwimPose('jellyfish', elapsed)
      expect(oceanFeedingPose('jellyfish', normal, elapsed)).toEqual(normal)
    }
  })

  it('keeps the turtle on its path initially and approaching after the fish arrives', () => {
    const normal = oceanSwimPose('sea-turtle', 1400)
    expect(oceanFeedingPose('sea-turtle', normal, 1400)).toEqual(normal)
    expect(distanceToFood('sea-turtle', 3000)).toBeGreaterThan(distanceToFood('tropical-fish', 3000))
    expect(distanceToFood('sea-turtle', 5000)).toBeLessThan(distanceToFood('sea-turtle', 3000))
  })

  it('brings the seahorse partway toward the food at a gentler pace', () => {
    const normal = oceanSwimPose('seahorse', 3300)
    const food = oceanFoodAt(3300)!
    const distance = distanceToFood('seahorse', 3300)
    expect(distance).toBeLessThan(Math.hypot(normal.x - food.x, normal.y - food.y))
    expect(distance).toBeGreaterThan(distanceToFood('tropical-fish', 3300))
  })

  it('keeps fish, seahorse and turtle positions continuous through a feeding tap while showing their reactions', () => {
    const tapAt = 5600
    const feedingAtTap = 3400
    const turtleTurn = startOceanTurtleTurn(tapAt)
    expect(turtleTurn).toBeDefined()
    for (const id of ['tropical-fish', 'seahorse', 'sea-turtle'] as const) {
      const duration = oceanTapDuration[id]
      function poseAt(offset: number, feeding = true) {
        const sinceTap = id !== 'sea-turtle' && offset >= 0 && offset < duration ? offset : Infinity
        const turn = id === 'sea-turtle' && offset >= 0 ? turtleTurn : undefined
        return oceanSwimmerPose(id, tapAt + offset, feeding ? feedingAtTap + offset : Infinity, sinceTap, turn)
      }

      for (const [before, after] of [[-1, 1], [duration - 1, duration]]) {
        const first = poseAt(before)
        const next = poseAt(after)
        expect(Math.hypot(next.x - first.x, next.y - first.y), id).toBeLessThan(.001)
      }

      const peak = id === 'tropical-fish' ? 250 : duration / 2
      const time = tapAt + peak
      const turn = id === 'sea-turtle' ? turtleTurn : undefined
      const swim = oceanSwimPose(id, time, peak, turn)
      expect(poseAt(peak, false)).toEqual(swim)
      const normal = oceanSwimPose(id, time, Infinity, turn)
      const feeding = oceanFeedingPose(id, normal, feedingAtTap + peak)
      const reaction = poseAt(peak)
      expect(reaction).toMatchObject({ facing: swim.facing, scale: swim.scale, brightness: swim.brightness })
      expect(reaction.x - feeding.x).toBeCloseTo(swim.x - normal.x, 8)
      expect(reaction.y - feeding.y).toBeCloseTo(swim.y - normal.y, 8)
    }
  })

  it('shows food at a fixed position briefly with reduced motion', () => {
    const start = oceanFoodAt(0, true)!
    expect(start.opacity).toBeGreaterThan(0)
    expect(oceanFoodAt(900, true)).toMatchObject({ x: start.x, y: start.y })
    expect(oceanFoodAt(1100, true)).toBeUndefined()
  })

  it('produces identical food and swim poses for identical inputs', () => {
    for (const elapsed of [400, 2200, 3600, 5800]) {
      expect(oceanFoodAt(elapsed)).toEqual(oceanFoodAt(elapsed))
      for (const id of swimmers) {
        const normal = oceanSwimPose(id, 8500 + elapsed)
        expect(oceanFeedingPose(id, normal, elapsed)).toEqual(oceanFeedingPose(id, normal, elapsed))
      }
    }
  })
})
