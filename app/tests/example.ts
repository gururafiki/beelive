import type { Choices } from '../src/search.ts'

export const KINGS_CROSS = '910GKNGX', CANARY_WHARF = '910GCANWHRF'

export const NOTHING: Choices = { types: [], ages: [], bedrooms: 0, size: 0, price: 0, places: [{ station: KINGS_CROSS, minutes: 0 }], years: 5, wishes: {}, musts: ['price', 'way'], level: 'wards' }

// The example search from docs/architecture.md
export const EXAMPLE: Choices = {
  ...NOTHING, types: ['detached', 'semi', 'terraced'], bedrooms: 3, price: 700000, places: [{ station: KINGS_CROSS, minutes: 45 }],
  wishes: { outstanding_primary: '1', primary_results: 'above', quiet: 'most', park: 'most', change: 'up' },
}
