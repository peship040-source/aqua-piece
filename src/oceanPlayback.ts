import { oceanSwimmerPose } from './oceanFeeding'
import { oceanTapDuration, startOceanTurtleTurn, type OceanSwimmer } from './oceanSwim'
import { oceanWhimsyOffset, type OceanWhimsyPlayback } from './oceanWhimsy'

// Transient state belongs to the open ocean, never to the saved placements.
export class OceanPlayback {
  elapsed = 0
  private taps = new Map<OceanSwimmer, number>()
  private turtleTurn?: ReturnType<typeof startOceanTurtleTurn>
  private whimsy: OceanWhimsyPlayback = {}
  private facings = new Map<OceanSwimmer, { time: number; value: number }>()

  tap(id: OceanSwimmer) {
    if (id === 'sea-turtle') {
      this.turtleTurn = startOceanTurtleTurn(this.elapsed, this.turtleTurn)
    } else if (!this.taps.has(id)) {
      this.taps.set(id, this.elapsed)
    }
  }

  pauseMotion() {
    this.taps.clear()
    this.facings.clear()
  }

  resetSwimmer(id: OceanSwimmer) {
    this.taps.delete(id)
    this.facings.delete(id)
    if (id === 'sea-turtle') this.turtleTurn = undefined
    // Also skip a whimsy window that began while the swimmer was stored.
    oceanWhimsyOffset(id, this.elapsed, this.whimsy, true)
  }

  pose(id: OceanSwimmer, feedingElapsed: number, reducedMotion: boolean) {
    const startedAt = this.taps.get(id)
    const sinceTap = startedAt === undefined ? Infinity : this.elapsed - startedAt
    if (startedAt !== undefined && sinceTap >= oceanTapDuration[id]) this.taps.delete(id)
    const pose = oceanSwimmerPose(id, this.elapsed, feedingElapsed, sinceTap, this.turtleTurn, reducedMotion, this.whimsy)
    if (reducedMotion) return { ...pose, facing: Math.sign(pose.facing) || 1 }

    // Limit abrupt direction changes to a full flip in 120 ms. Slower turns pass through unchanged.
    const previous = this.facings.get(id)
    if (previous) {
      const step = 2 * (this.elapsed - previous.time) / 120
      pose.facing = Math.max(previous.value - step, Math.min(previous.value + step, pose.facing))
    }
    this.facings.set(id, { time: this.elapsed, value: pose.facing })
    return pose
  }
}
