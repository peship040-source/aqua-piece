import { ITEMS } from './game/items'
import type { OceanPosition, Progress } from './save'

const oceanSpots: OceanPosition[] = [
  { x: .28, y: .89 }, { x: .72, y: .89 }, { x: .5, y: .68 },
  { x: .18, y: .57 }, { x: .82, y: .57 }, { x: .21, y: .33 },
  { x: .5, y: .18 }, { x: .5, y: .43 }, { x: .79, y: .34 }, { x: .82, y: .77 },
]

export function oceanPlacements(progress: Progress) {
  return ITEMS.flatMap((item, index) => progress.collection.includes(item.id) ? [{
    item,
    index,
    position: progress.ocean[item.id] ?? oceanSpots[index],
    hidden: progress.oceanHidden.includes(item.id),
  }] : [])
}

export function setOceanHidden(progress: Progress, id: string, hidden: boolean): Progress {
  if (!progress.collection.includes(id) || progress.oceanHidden.includes(id) === hidden) return progress
  return {
    ...progress,
    oceanHidden: hidden ? [...progress.oceanHidden, id] : progress.oceanHidden.filter(itemId => itemId !== id),
  }
}
