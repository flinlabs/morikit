import db from '../db/awakeners.json'
import { covenantEntry, covenantRoles, slotGoals, statTiers, substatGoals } from '../lib/covenant-goals'
import { SUBSTAT_LABEL as L } from '../lib/substats'
const S: Record<string, string> = { CRIT_RATE: 'CR', CRIT_DMG: 'CDMG', DMG_AMP: 'Amp', DEATH_RESISTANCE: 'DR', REALM_MASTERY: 'RM', SIGIL_YIELD: 'Sigil', ALIEMUS_REGEN: 'Aliemus', KEYFLARE_REGEN: 'Keyflare' }
const rows: string[] = ['| Awakener | Role | Priority | I | II | III | IV | V | VI | Extras |', '|---|---|---|---|---|---|---|---|---|---|']
const ents = Object.entries(db as Record<string, { name: string }>).sort((a, b) => a[1].name.localeCompare(b[1].name))
for (const [id, a] of ents) {
  const e = covenantEntry(id)!
  for (const role of covenantRoles(id)) {
    const pri = statTiers(id, role).map((t) => t.map((s) => S[s]).join(' = ')).join(' > ')
    const g = slotGoals(id, role).map((x) => (x.filler ? (x.slot === 2 ? 'Any' : S[x.main] + '*') : S[x.main]) + (x.alternates.length ? `/${x.alternates.map((s) => S[s]).join('/')}` : ''))
    const ex = [e.e1 && `E1+: ${e.e1.stats.map((s) => S[s]).join(', ')} ${e.e1.alone ? 'alone ' : ''}at tier ${e.e1.tier}`, e.pureChaos && `Pure Chaos: ${e.pureChaos.map((s) => S[s]).join(', ')}`, e.avoid && `Avoid ${e.avoid.map((s) => S[s]).join(', ')}`].filter(Boolean).join('; ')
    rows.push(`| ${a.name} | ${role === 'dps' ? 'DPS' : 'Support'} | ${pri} | ${g.join(' | ')} | ${ex} |`)
  }
}
console.log(rows.join('\n'))
