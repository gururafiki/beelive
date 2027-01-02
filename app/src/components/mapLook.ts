// The free map of OpenFreeMap in our own calm colours. Names, small roads and buildings appear when you zoom in.
import type { StyleSpecification } from 'maplibre-gl'

const LOOK: [RegExp, string][] = [
  [/^background/, '#F6F3EA'], [/park/, '#C6E3AD'], [/wood/, '#B2D79A'], [/residential/, '#F0ECE0'], [/water/, '#9AD3E3'], [/building/, '#E9E2D3'],
  [/rail/, '#D0C7B7'], [/casing/, '#E6DFCF'], [/highway|road|bridge|tunnel/, '#FFFFFF'],
]
const LEAVE_OUT = /boundary|aeroway|pier|ice|glacier|path|dashline|subtle/

// If the map service doesn't answer, our coloured areas stand on an empty background.
const empty = (): StyleSpecification => ({ version: 8, sources: {}, layers: [{ id: 'background', type: 'background' }] })

export async function mapLook() {
  const look: StyleSpecification = await fetch('https://tiles.openfreemap.org/styles/positron').then((answer) => (answer.ok ? answer.json() : empty())).catch(empty)
  look.layers = look.layers.filter(({ id }) => !LEAVE_OUT.test(id))
  for (const layer of look.layers) {
    const colour = LOOK.find(([name]) => name.test(layer.id))?.[1]
    if (layer.type === 'symbol') layer.minzoom = Math.max(layer.minzoom ?? 0, 12)
    else if (colour) Object.assign((layer.paint ??= {}), { [`${layer.type}-color`]: colour }, layer.type === 'fill' && { 'fill-opacity': 1 })
  }
  return look
}
