import { COLORS, SIZE, findRuns, hasMove, status, type Game, type Tile } from './game/engine'
import { ITEMS, itemForStage } from './game/items'
import { ENDLESS_DEF, earnedStars, STAGES, stageDef, type StageDef } from './game/stages'

export const SAVE_KEY = 'aqua-piece-v1'
export const SAVE_BACKUP_KEY = 'aqua-piece-v1-backup'
const SAVE_VERSION = 6
const saveWritesBlocked = new WeakSet<Storage>()
let storageLookupFailed = false
export type OceanPosition = { x: number; y: number }
export type Progress = { unlocked: number; stars: Record<number, number>; best: Record<number, number>; collection: string[]; endlessBest: number; ocean: Record<string, OceanPosition>; oceanHidden: string[] }
export type CurrentGame = { seed: number; game: Game }
export type Save = { version: 6; progress: Progress; current: CurrentGame | null }
type Version5Save = { version: 5; progress: Omit<Progress, 'oceanHidden'>; current: CurrentGame | null }
type Version4Save = { version: 4; progress: Omit<Version5Save['progress'], 'ocean'>; current: CurrentGame | null }
type Version3Save = { version: 3; progress: Omit<Version4Save['progress'], 'endlessBest'>; current: CurrentGame | null }
type Version2Save = { version: 2; progress: Omit<Version3Save['progress'], 'collection'>; current: CurrentGame | null }
type LegacySave = { version: 1; seed: number; best: number; game: Omit<Game, 'collected' | 'stageId'> }
type VersionedSave = LegacySave | Version2Save | Version3Save | Version4Save | Version5Save | Save

const freshSave = (): Save => ({ version: SAVE_VERSION, progress: { unlocked: 1, stars: {}, best: {}, collection: [], endlessBest: 0, ocean: {}, oceanHidden: [] }, current: null })

const integer = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max

function isTile(tile: Tile): boolean {
  return !!tile && integer(tile.color, COLORS - 1) &&
    (tile.special === undefined || ['line-row', 'line-column', 'burst', 'color'].includes(tile.special))
}

function isStageMap(value: unknown, max?: number): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([id, count]) => STAGES.some(def => String(def.id) === id) && integer(count, max))
}

function validCollection(value: unknown): boolean {
  return Array.isArray(value) && new Set(value).size === value.length &&
    value.every(id => ITEMS.some(item => item.id === id))
}

function validOceanHidden(value: unknown, collection: string[]): boolean {
  return Array.isArray(value) && new Set(value).size === value.length &&
    Array.from(value).every(id => typeof id === 'string' && collection.includes(id))
}

const unitCoordinate = (value: unknown): boolean =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

function validOcean(value: unknown): boolean {
  // JSON objects have Object.prototype. Arrays and primitives are excluded.
  return !!value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.entries(value).every(([id, position]) =>
      ITEMS.some(item => item.id === id) && !!position &&
      Object.getPrototypeOf(position) === Object.prototype && unitCoordinate(position.x) && unitCoordinate(position.y))
}

function validGame(game: Game, def: StageDef): boolean {
  return integer(game.moves, def.moves) && integer(game.score) && game.goal === def.target &&
    Array.isArray(game.collected) && game.collected.length === COLORS && game.collected.every(count => integer(count)) &&
    Array.isArray(game.board) && game.board.length === SIZE * SIZE && game.board.every(isTile) &&
    !findRuns(game.board).length && (status(game, def) !== 'playing' || hasMove(game.board))
}

function validCurrent(current: CurrentGame | null): boolean {
  if (current === null) return true
  if (!current?.game || current.game.stageId === ENDLESS_DEF.id || !integer(current.seed, 0xffffffff)) return false
  const def = stageDef(current.game.stageId)
  return !!def && validGame(current.game, def) && status(current.game, def) === 'playing'
}

function stageOneGame(game: LegacySave['game']): Game {
  return { ...game, stageId: STAGES[0].id, collected: Array<number>(COLORS).fill(0) }
}

function migrateV1({ seed, best, game, ...fields }: LegacySave): Version2Save {
  const def = STAGES[0]
  const migrated = stageOneGame(game)
  return {
    ...fields,
    version: 2,
    progress: { unlocked: 1, stars: {}, best: { 1: best } },
    current: status(migrated, def) === 'playing' ? { seed, game: migrated } : null,
  }
}

function parseSave(raw: string | null): unknown {
  if (raw === null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function isVersionedSave(value: unknown): value is VersionedSave {
  if (!value || typeof value !== 'object' || !('version' in value)) return false
  return integer(value.version, SAVE_VERSION) && value.version >= 1
}

function validVersionedSave(save: VersionedSave): boolean {
  if (save.version === 1) {
    return integer(save.seed, 0xffffffff) && integer(save.best) && !!save.game &&
      validGame(stageOneGame(save.game), STAGES[0])
  }

  const { progress } = save
  if (!progress || typeof progress !== 'object') return false
  const { unlocked, stars, best, collection, endlessBest, ocean } = progress as Partial<Progress>
  return integer(unlocked, STAGES.length) && unlocked >= 1 && isStageMap(stars, 3) &&
    isStageMap(best) && validCurrent(save.current) &&
    ((save.version < 3 && !('collection' in progress)) || validCollection(collection)) &&
    ((save.version < 4 && !('endlessBest' in progress)) || integer(endlessBest)) &&
    ((save.version < 5 && !('ocean' in progress)) || validOcean(ocean))
}

export function migrateSave(raw: unknown): Save | null {
  try {
    if (!isVersionedSave(raw)) return null
    if (!validVersionedSave(raw)) return null
    let save = raw.version === 1 ? migrateV1(raw) : raw
    if (save.version === 2) {
      const collection = ITEMS.filter(item => (save.progress.stars[item.stageId] ?? 0) > 0).map(item => item.id)
      save = { ...save, version: 3, progress: { collection, ...save.progress } }
    }
    if (save.version === 3) save = { ...save, version: 4, progress: { endlessBest: 0, ...save.progress } }
    if (save.version === 4) save = { ...save, version: 5, progress: { ocean: {}, ...save.progress } }
    if (save.version === 5) save = { ...save, version: 6, progress: { oceanHidden: [], ...save.progress } }
    return validOceanHidden(save.progress.oceanHidden, save.progress.collection) ? save : null
  } catch {
    return null
  }
}

export function decodeSave(raw: string | null): Save | null {
  return migrateSave(parseSave(raw))
}

function migrateStoredSave(storage: Storage, raw: string, allowUnbackedMigration = false): Save | null {
  const save = parseSave(raw)
  const migrated = migrateSave(save)
  if (migrated && !saveWritesBlocked.has(storage) && isVersionedSave(save) && save.version < SAVE_VERSION &&
      storage.getItem(SAVE_BACKUP_KEY) !== raw) {
    try {
      storage.setItem(SAVE_BACKUP_KEY, raw)
    } catch {
      if (!allowUnbackedMigration) return null
      // Keep the legacy data recoverable while the session uses the migrated save.
      saveWritesBlocked.add(storage)
    }
  }
  return migrated
}

export function loadSave(): Save {
  let storage: Storage | undefined
  try {
    storage = localStorage
    const raw = storage.getItem(SAVE_KEY)
    storageLookupFailed = false
    if (raw === null) return freshSave()
    const save = migrateStoredSave(storage, raw, true)
    if (save) return save
  } catch {
    // If reading fails, the fresh in-memory progress must never replace the stored data.
  }
  if (storage) saveWritesBlocked.add(storage)
  else storageLookupFailed = true
  return freshSave()
}

export function recordClear(progress: Progress, def: StageDef, game: Game): Progress {
  const { id } = def
  const item = itemForStage(id)
  return {
    ...progress,
    unlocked: Math.max(progress.unlocked, Math.min(STAGES.length, id + 1)),
    stars: { ...progress.stars, [id]: Math.max(progress.stars[id] ?? 0, earnedStars(def, game)) },
    best: { ...progress.best, [id]: Math.max(progress.best[id] ?? 0, game.score) },
    collection: item && !progress.collection.includes(item.id) ? [...progress.collection, item.id] : progress.collection,
  }
}

export function storeSave(save: Save) {
  try {
    if (storageLookupFailed) return
    const storage = localStorage
    if (saveWritesBlocked.has(storage)) return
    const raw = storage.getItem(SAVE_KEY)
    // A fallback session may play in memory while the original stays recoverable.
    if (raw !== null && !migrateStoredSave(storage, raw)) return
    storage.setItem(SAVE_KEY, JSON.stringify(save))
  } catch {
    // The game stays playable if browser storage is unavailable.
  }
}
