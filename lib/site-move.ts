import type { UserRoster } from './types'

/* ---------------------------------------------------------------------------
   Moving from the old address to morikit.org.

   A collection is saved in the browser, and a browser keeps one store per
   address. So a collection saved at the old address does not exist at the new
   one, and a plain redirect would strand it.

   The old address therefore keeps serving the app for a while. When it loads,
   it reads the saved collection and sends the browser to the new address with
   the collection packed into the part of the link after "#". That part never
   leaves the browser, so nothing is uploaded. The new address unpacks it and
   saves it, once.

   Everything here is plain logic with no page access, so it can be tested. The
   page side lives in components/SiteMove.tsx.
--------------------------------------------------------------------------- */

/** Addresses the site used to live at. Exact host names, no previews. */
export const OLD_HOSTS: readonly string[] = ['morimens-team-builder.vercel.app']

/** Where the site lives now. */
export const NEW_ORIGIN = 'https://morikit.org'

/** Name of the value in the link, as in `#move=...`. */
export const MOVE_PARAM = 'move'

/** Set in the link when the quick guide was already dismissed: `#seen=1`. */
export const SEEN_PARAM = 'seen'

/** Remembers which carried collection this address has already dealt with. */
export const MOVE_HANDLED_KEY = 'morikit.move.handled.v1'

/**
 * Longest packed collection a link may carry. A packed collection is a few
 * thousand characters. This only stops the rare browser that cannot compress
 * from building a link too long to open.
 */
export const MAX_PACKED_LENGTH = 60_000

export interface MovePayload {
  v: 1
  /** The collection saved at the old address. */
  roster: UserRoster
}

export function isOldHost(hostname: string): boolean {
  return OLD_HOSTS.includes(hostname.toLowerCase())
}

/** True when the page is already at the new address. Guards against a loop. */
export function isNewHost(hostname: string): boolean {
  return hostname.toLowerCase() === new URL(NEW_ORIGIN).hostname
}

/**
 * The link to open at the new address, keeping the page the visitor was on.
 * `seenGuide` travels beside the collection, not inside it, so the new address
 * can read it at once and keep the quick guide from opening a second time.
 */
export function moveUrl(
  pathname: string,
  search: string,
  packed?: string,
  seenGuide = false
): string {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`
  const parts: string[] = []
  if (packed) parts.push(`${MOVE_PARAM}=${packed}`)
  if (seenGuide) parts.push(`${SEEN_PARAM}=1`)
  return `${NEW_ORIGIN}${path}${search}${parts.length ? `#${parts.join('&')}` : ''}`
}

/** Reads the packed collection out of a link's "#" part, if there is one. */
export function packedFromHash(hash: string): string | null {
  const text = hash.startsWith('#') ? hash.slice(1) : hash
  const value = new URLSearchParams(text).get(MOVE_PARAM)
  return value ? value : null
}

/** Whether the link says the quick guide was already dismissed. */
export function seenFromHash(hash: string): boolean {
  const text = hash.startsWith('#') ? hash.slice(1) : hash
  return new URLSearchParams(text).get(SEEN_PARAM) === '1'
}

/** Same check the inventory import uses before it accepts a file. */
export function looksLikeRoster(value: unknown): value is UserRoster {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  const isMap = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x)
  return isMap(r.awakeners) && isMap(r.wheels) && isMap(r.covenants) && isMap(r.posses)
}

// --- packing ---------------------------------------------------------------

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function throughStream(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array> {
  const piped = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(piped).arrayBuffer())
}

/** Whether this browser can compress. Passed in by tests to try both paths. */
export function canCompress(): boolean {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined'
}

/**
 * Packs a payload into link-safe text. The first character says how:
 * "g" is gzip, "j" is plain JSON for browsers that cannot compress.
 */
export async function packMove(payload: MovePayload, compress = canCompress()): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  if (!compress) return `j${toBase64Url(bytes)}`
  return `g${toBase64Url(await throughStream(bytes, new CompressionStream('gzip')))}`
}

/** Unpacks link text. Returns null for anything that is not a sound payload. */
export async function unpackMove(packed: string): Promise<MovePayload | null> {
  try {
    const kind = packed[0]
    let bytes = fromBase64Url(packed.slice(1))
    if (kind === 'g') {
      if (!canCompress()) return null
      bytes = await throughStream(bytes, new DecompressionStream('gzip'))
    } else if (kind !== 'j') {
      return null
    }
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (!parsed || typeof parsed !== 'object') return null
    const p = parsed as Record<string, unknown>
    if (p.v !== 1) return null
    if (!looksLikeRoster(p.roster)) return null
    return { v: 1, roster: p.roster }
  } catch {
    return null
  }
}

// --- deciding what the new address does ------------------------------------

/** Identifies one carried collection, so it is dealt with once. */
export function moveStamp(roster: UserRoster): string {
  return roster.lastUpdated || 'no-date'
}

export type MoveDecision =
  /** Nothing to do: this collection was already handled, or is the one saved here. */
  | 'ignore'
  /** Nothing is saved here yet, so the carried collection is saved. */
  | 'adopt'
  /** A different collection is already saved here, so the player chooses. */
  | 'ask'

export function decideMove(
  payload: MovePayload,
  savedHere: string | null,
  handledStamp: string | null
): MoveDecision {
  if (handledStamp === moveStamp(payload.roster)) return 'ignore'
  if (!savedHere) return 'adopt'
  try {
    const here = JSON.parse(savedHere) as UserRoster
    if (here.lastUpdated && here.lastUpdated === payload.roster.lastUpdated) return 'ignore'
  } catch {
    // What is saved here cannot be read, so the carried collection replaces it.
    return 'adopt'
  }
  return 'ask'
}
