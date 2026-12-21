import { describe, expect, it } from 'vitest'
import { isRiotApiKey, parseRiotId, sameRiotId } from './lookup'

describe('parseRiotId', () => {
  it('splits name and tag, keeping spaces inside the name', () => {
    expect(parseRiotId('  Some Player#TR1 ')).toEqual({ name: 'Some Player', tag: 'TR1' })
    expect(parseRiotId('Name # EUW')).toEqual({ name: 'Name', tag: 'EUW' })
  })

  it('rejects anything without a name and a tag', () => {
    for (const bad of ['', 'Name', 'Name#', '#TAG', 'a#b#c', 'Name#X']) expect(parseRiotId(bad)).toBeNull()
  })

  it('compares ids without case', () => {
    expect(sameRiotId({ name: 'Edex', tag: 'YKS' }, { name: 'edex', tag: 'yks' })).toBe(true)
    expect(sameRiotId({ name: 'Edex', tag: 'YKS' }, { name: 'Edex', tag: 'TR1' })).toBe(false)
  })
})

describe('isRiotApiKey', () => {
  it('accepts only the portal key format', () => {
    expect(isRiotApiKey('RGAPI-01234567-89ab-cdef-0123-456789abcdef')).toBe(true)
    expect(isRiotApiKey('RGAPI-123')).toBe(false)
    expect(isRiotApiKey('hello')).toBe(false)
  })
})
