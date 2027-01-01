// What you chose. It stays on your device.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { loadStation } from './data'
import type { Choices } from './search'

export const KINGS_CROSS = '910GKNGX'
export const NOTHING: Choices = {
  types: [], ages: [], bedrooms: 0, size: 0, price: 0, places: [{ station: KINGS_CROSS, minutes: 0 }],
  years: 5, wishes: {}, musts: ['price', 'way'], level: 'wards',
}

export const useChoices = create<Choices>()(persist(() => NOTHING, { name: 'choices', version: 1, storage: createJSONStorage(() => AsyncStorage) }))
export const choose = useChoices.setState

// How you like to see numbers that make a whole
type View = { view: 'pictures' | 'pies' }
export const useView = create<View>()(persist((): View => ({ view: 'pictures' }), { name: 'view', storage: createJSONStorage(() => AsyncStorage) }))

// One tap puts it in, the next one takes it out. The one that you tapped last comes last.
export const toggle = (list: string[], one: string) => (list.includes(one) ? list.filter((other) => other !== one) : [...list, one])
export const toggleMust = (id: string) => choose(({ musts }) => ({ musts: toggle(musts, id) }))

// Without an option, the wish goes away.
export const setWish = (id: string, option?: string) => choose(({ wishes, musts }) => {
  const { [id]: _, ...others } = wishes
  return option ? { wishes: { ...wishes, [id]: option } } : { wishes: others, musts: musts.filter((must) => must !== id) }
})

// Where you come home from. The minutes to a new station have to be loaded first.
export async function setPlace(at: number, place?: Partial<Choices['places'][0]>) {
  if (place?.station) await loadStation(place.station)
  choose(({ places }) => {
    const next = [...places]
    if (place) next[at] = { ...(next[at] ?? { station: KINGS_CROSS, minutes: 45 }), ...place }
    else next.splice(at, 1)
    return { places: next }
  })
}
