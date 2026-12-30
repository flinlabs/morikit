/**
 * The name a player sees for each team role. One table for every screen, so a
 * role reads the same on a board, in a team card and in an Awakener's details.
 */
export const ROLE_LABEL: Record<string, string> = {
  main_dps: 'Main DPS',
  sub_dps: 'Sub DPS',
  embryo_gen: 'Embryo generator',
  aliemus_battery: 'Aliemus battery',
  vuln_applier: 'Vulnerable applier',
  weak_applier: 'Weakness applier',
  shielder: 'Shielder',
  healer: 'Healer',
  death_resist: 'Death-resist support',
  str_support: 'STR support',
  keyflare_support: 'Keyflare support',
  card_cycler: 'Card cycler',
  tentacle_enabler: 'Tentacle enabler',
  leap_support: 'Leap support',
  annihilation_support: 'Annihilation support',
  ultra_space_manager: 'Ultra-space manager',
  sacrifice_engine: 'Sacrifice engine',
  birth_ritual_stacker: 'Birth Ritual stacker',
  corrosion_applier: 'Corrosion applier',
  strike_enabler: 'Strike enabler',
  relic_gen: 'Relic generator',
  poison_stacker: 'Poison stacker',
}

/** A role key in plain words. A key with no entry loses its underscores. */
export function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role.replace(/_/g, ' ')
}
