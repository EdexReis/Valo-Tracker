/** Helpers for the profile search. */

export interface RiotId {
  name: string
  tag: string
}

/** "Name#TAG" -> parts, or null when it is not a Riot ID. */
export function parseRiotId(input: string): RiotId | null {
  const m = input.trim().match(/^([^#]{1,32}?)\s*#\s*([^#\s]{2,8})$/u)
  return m ? { name: m[1], tag: m[2] } : null
}

export function sameRiotId(a: RiotId, b: RiotId): boolean {
  const norm = (s: string): string => s.normalize('NFKC').toLowerCase()
  return norm(a.name) === norm(b.name) && norm(a.tag) === norm(b.tag)
}

export function isRiotApiKey(key: string): boolean {
  return /^RGAPI-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)
}
