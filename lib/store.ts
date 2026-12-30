import { create } from 'zustand'
import type {
  CovenantPiece,
  UserRoster,
  EnlightenSlot,
  SkillSlot,
  ArcRuleset,
  Realm,
} from './types'
import {
  loadRoster,
  saveRoster,
  createEmptyRoster,
  setAwakenerOwned,
  setAwakenerEntry,
  setEnlightenLevel,
  setSkillLevel,
  setTalentLevel,
  setWheelOwned,
  setWheelEntry,
  setCovenantEntry,
  addCovenantCopy,
  removeCovenantCopy,
  bindCovenantCopy,
  wearCovenant,
  wearSecondCovenant,
  wearCopy,
  setCopyLabel,
  newCovenantCopy,
  takeOffCovenant,
  takeOffSet,
  setPieceSet,
  setCovenantPiece,
  removeCovenantPiece,
  setPieceBound,
  setPosseUnlocked,
  setArcRuleset,
  setKeeperLevel,
  setCurrency,
  migrateRoster,
  ownStarters,
  getOwnedAwakenerIds,
  getOwnedWheelIds,
  getUnlockedPosseCount,
  setAllAwakenersOwned,
  setAllWheelsOwned,
  setAllCovenantsOwned,
  setAllPossesUnlocked,
} from './roster'

// ---------------------------------------------------------------------------
// Store shape
// ---------------------------------------------------------------------------

interface RosterStore {
  roster: UserRoster
  isHydrated: boolean

  // Lifecycle
  hydrate: () => void
  reset: () => void
  importRoster: (roster: UserRoster) => void

  // Awakener actions
  setAwakenerOwned: (id: string, owned: boolean) => void
  setEnlightenLevel: (id: string, slot: EnlightenSlot, copies: number) => void
  setCharacterLevel: (id: string, level: number) => void
  setSkillLevel: (id: string, slot: SkillSlot, level: number) => void
  setTalentLevel: (
    id: string,
    talent: 'madnessOmen' | 'soulforgeAptitude' | 'gnosticPotential',
    level: number
  ) => void

  // Wheel actions
  setWheelOwned: (id: string, owned: boolean) => void
  setWheelStarLevel: (id: string, starLevel: number) => void
  setWheelStackLevel: (id: string, stackLevel: number) => void

  // Covenant actions
  setCovenantOwned: (id: string, owned: boolean) => void
  addCovenantCopy: (id: string) => void
  removeCovenantCopy: (id: string, copyId: string) => void
  bindCovenantCopy: (id: string, copyId: string, awakenerId?: string) => void
  wearCovenant: (id: string, awakenerId: string) => void
  wearSecondCovenant: (id: string, awakenerId: string, copyId?: string) => void
  /** Puts one exact copy on an Awakener, or takes it off with no Awakener. */
  wearCopy: (id: string, copyId: string, awakenerId?: string) => void
  setCopyLabel: (id: string, copyId: string, label: string) => void
  /** Starts an empty copy of a set and returns its id. */
  newCovenantCopy: (id: string) => string
  takeOffCovenant: (awakenerId: string) => void
  takeOffSet: (awakenerId: string, id: string) => void
  setPieceSet: (awakenerId: string, slot: number, id: string) => void
  setCovenantPiece: (id: string, copyId: string, piece: CovenantPiece) => void
  removeCovenantPiece: (id: string, copyId: string, slot: CovenantPiece['slot']) => void
  setPieceBound: (
    id: string,
    copyId: string,
    slot: CovenantPiece['slot'],
    bound: boolean,
    awakenerId: string
  ) => void

  // Posse actions
  setPosseUnlocked: (id: string, unlocked: boolean) => void

  // Bulk ownership (own all / own none)
  setAllAwakenersOwned: (ids: string[], owned: boolean) => void
  setAllWheelsOwned: (ids: string[], owned: boolean) => void
  setAllCovenantsOwned: (ids: string[], owned: boolean) => void
  setAllPossesUnlocked: (ids: string[], unlocked: boolean) => void

  // Settings actions
  setArcRuleset: (ruleset: ArcRuleset) => void
  setKeeperLevel: (level: number) => void
  setCurrency: (slug: string, count: number) => void
  setPreferredRealm: (realm: Realm | undefined) => void

  // Derived
  ownedAwakenerCount: () => number
  ownedWheelCount: () => number
  unlockedPosseCount: () => number
}

// ---------------------------------------------------------------------------
// Helper: update roster and persist
// ---------------------------------------------------------------------------

function updateAndSave(
  set: (fn: (state: RosterStore) => Partial<RosterStore>) => void,
  updater: (roster: UserRoster) => UserRoster
) {
  set((state) => {
    const updated = updater(state.roster)
    saveRoster(updated)
    return { roster: updated }
  })
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useRosterStore = create<RosterStore>((set, get) => ({
  roster: createEmptyRoster(),
  isHydrated: false,

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  hydrate: () => {
    const roster = loadRoster()
    set({ roster, isHydrated: true })
  },

  reset: () => {
    const fresh = createEmptyRoster()
    saveRoster(fresh)
    set({ roster: fresh })
  },

  importRoster: (roster) => {
    // Migrate on the way in, so a backup exported under an older schema comes
    // back in the state the app currently produces rather than an obsolete one.
    const migrated = ownStarters(migrateRoster(roster))
    saveRoster(migrated)
    set({ roster: migrated })
  },

  // ---------------------------------------------------------------------------
  // Awakener actions
  // ---------------------------------------------------------------------------

  setAwakenerOwned: (id, owned) =>
    updateAndSave(set, (r) => setAwakenerOwned(r, id, owned)),

  setEnlightenLevel: (id, slot, copies) =>
    updateAndSave(set, (r) => setEnlightenLevel(r, id, slot, copies)),

  setCharacterLevel: (id, level) =>
    updateAndSave(set, (r) => setAwakenerEntry(r, id, { characterLevel: level })),

  setSkillLevel: (id, slot, level) =>
    updateAndSave(set, (r) => setSkillLevel(r, id, slot, level)),

  setTalentLevel: (id, talent, level) =>
    updateAndSave(set, (r) => setTalentLevel(r, id, talent, level)),

  // ---------------------------------------------------------------------------
  // Wheel actions
  // ---------------------------------------------------------------------------

  setWheelOwned: (id, owned) =>
    updateAndSave(set, (r) => setWheelOwned(r, id, owned)),

  setWheelStarLevel: (id, starLevel) =>
    updateAndSave(set, (r) => setWheelEntry(r, id, { starLevel })),

  setWheelStackLevel: (id, stackLevel) =>
    updateAndSave(set, (r) => setWheelEntry(r, id, { stackLevel })),

  // ---------------------------------------------------------------------------
  // Covenant actions
  // ---------------------------------------------------------------------------

  addCovenantCopy: (id) => updateAndSave(set, (r) => addCovenantCopy(r, id)),

  removeCovenantCopy: (id, copyId) =>
    updateAndSave(set, (r) => removeCovenantCopy(r, id, copyId)),


  bindCovenantCopy: (id, copyId, awakenerId) =>
    updateAndSave(set, (r) => bindCovenantCopy(r, id, copyId, awakenerId)),

  wearCovenant: (id, awakenerId) => updateAndSave(set, (r) => wearCovenant(r, id, awakenerId)),

  takeOffCovenant: (awakenerId) => updateAndSave(set, (r) => takeOffCovenant(r, awakenerId)),
  wearCopy: (id, copyId, awakenerId) =>
    updateAndSave(set, (r) => wearCopy(r, id, copyId, awakenerId)),
  setCopyLabel: (id, copyId, label) => updateAndSave(set, (r) => setCopyLabel(r, id, copyId, label)),
  newCovenantCopy: (id) => {
    let made = ''
    updateAndSave(set, (r) => {
      const next = newCovenantCopy(r, id)
      made = next.copyId
      return next.roster
    })
    return made
  },
  wearSecondCovenant: (id, awakenerId, copyId) =>
    updateAndSave(set, (r) => wearSecondCovenant(r, id, awakenerId, copyId)),
  takeOffSet: (awakenerId, id) => updateAndSave(set, (r) => takeOffSet(r, awakenerId, id)),
  setPieceSet: (awakenerId, slot, id) =>
    updateAndSave(set, (r) => setPieceSet(r, awakenerId, slot, id)),

  setCovenantPiece: (id, copyId, piece) =>
    updateAndSave(set, (r) => setCovenantPiece(r, id, copyId, piece)),

  removeCovenantPiece: (id, copyId, slot) =>
    updateAndSave(set, (r) => removeCovenantPiece(r, id, copyId, slot)),

  setPieceBound: (id, copyId, slot, bound, awakenerId) =>
    updateAndSave(set, (r) => setPieceBound(r, id, copyId, slot, bound, awakenerId)),

  setCovenantOwned: (id, owned) =>
    updateAndSave(set, (r) => setCovenantEntry(r, id, { owned })),

  // ---------------------------------------------------------------------------
  // Posse actions
  // ---------------------------------------------------------------------------

  setPosseUnlocked: (id, unlocked) =>
    updateAndSave(set, (r) => setPosseUnlocked(r, id, unlocked)),

  // ---------------------------------------------------------------------------
  // Bulk ownership
  // ---------------------------------------------------------------------------

  setAllAwakenersOwned: (ids, owned) =>
    updateAndSave(set, (r) => setAllAwakenersOwned(r, ids, owned)),

  setAllWheelsOwned: (ids, owned) =>
    updateAndSave(set, (r) => setAllWheelsOwned(r, ids, owned)),

  setAllCovenantsOwned: (ids, owned) =>
    updateAndSave(set, (r) => setAllCovenantsOwned(r, ids, owned)),

  setAllPossesUnlocked: (ids, unlocked) =>
    updateAndSave(set, (r) => setAllPossesUnlocked(r, ids, unlocked)),

  // ---------------------------------------------------------------------------
  // Settings actions
  // ---------------------------------------------------------------------------

  setArcRuleset: (ruleset) =>
    updateAndSave(set, (r) => setArcRuleset(r, ruleset)),

  setKeeperLevel: (level) =>
    updateAndSave(set, (r) => setKeeperLevel(r, level)),

  setCurrency: (slug, count) =>
    updateAndSave(set, (r) => setCurrency(r, slug, count)),

  setPreferredRealm: (realm) =>
    updateAndSave(set, (r) => ({
      ...r,
      settings: { ...r.settings, preferredRealm: realm },
    })),

  // ---------------------------------------------------------------------------
  // Derived
  // ---------------------------------------------------------------------------

  ownedAwakenerCount: () => getOwnedAwakenerIds(get().roster).length,
  ownedWheelCount: () => getOwnedWheelIds(get().roster).length,
  unlockedPosseCount: () => getUnlockedPosseCount(get().roster),
}))