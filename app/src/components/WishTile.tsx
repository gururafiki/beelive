import { setWish, useChoices } from '@/choices'
import { options } from '@/search'
import { Drawing } from '@/street/Drawing'
import { FIELD, field } from '@/street/svg'
import { nameOf, tileOf } from '@/wishes'
import { Tile } from './parts'

// A wish as a picture. One tap puts it in your street, the next one takes it out.
export function WishTile({ id, height }: { id: string; height?: number }) {
  const on = id in useChoices().wishes
  return (
    <Tile name={nameOf(id)} on={on} tick height={height} onPress={() => setWish(id, on ? undefined : options(id)[0].key)}>
      <Drawing xml={field(tileOf(id), id === 'quiet')} {...FIELD} />
    </Tile>
  )
}
