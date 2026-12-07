import { expect, it } from 'vitest'
import { stage, seededRng } from './game/engine'
import { STAGES } from './game/stages'
import { oceanPlacements, setOceanHidden } from './oceanPlacement'
import { recordClear, type Progress } from './save'

const position = { x: .69, y: .74 }
const progress: Progress = {
  unlocked: 10, stars: {}, best: {}, endlessBest: 0,
  collection: ['seaglass-green', 'coral-shell', 'sea-turtle'],
  ocean: { 'seaglass-green': position }, oceanHidden: [],
}
const displayed = (progress: Progress) => oceanPlacements(progress).filter(entry => !entry.hidden)

it('excludes stored decorations and swimmers and keeps ownership and coordinates', () => {
  const hidden = setOceanHidden(setOceanHidden(progress, 'seaglass-green', true), 'sea-turtle', true)
  expect(displayed(hidden)).toEqual(displayed(progress).filter(({ item }) => item.id === 'coral-shell'))
  expect(hidden.collection).toBe(progress.collection)
  expect(hidden.ocean).toBe(progress.ocean)
  expect(displayed(setOceanHidden(hidden, 'seaglass-green', false)).find(({ item }) => item.id === 'seaglass-green')?.position)
    .toEqual(position)
  expect(displayed(setOceanHidden(hidden, 'sea-turtle', false)).some(({ item }) => item.id === 'sea-turtle')).toBe(true)
})

it('shows a newly earned reward at its default position and keeps previously hidden rewards stored', () => {
  const hidden = setOceanHidden(progress, 'seaglass-green', true)
  const updated = recordClear(hidden, STAGES[4], { ...stage(seededRng(14)), score: 3200 })
  expect(updated.collection).toContain('pearl-oyster')
  expect(updated.oceanHidden).toEqual(['seaglass-green'])
  expect(displayed(updated).find(({ item }) => item.id === 'pearl-oyster')?.position).toEqual({ x: .82, y: .57 })
  expect(recordClear(updated, STAGES[0], { ...stage(seededRng(14)), score: 1600 }).oceanHidden)
    .toEqual(['seaglass-green'])
})
