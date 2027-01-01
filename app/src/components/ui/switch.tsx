// From React Native Reusables, with our own size and colours. You can also tap a bit above and below it.
import * as Primitive from '@rn-primitives/switch'
import { View } from 'react-native'
import { cn } from '@/lib/utils'

export const Switch = ({ checked, ...props }: Primitive.RootProps) => (
  <Primitive.Root checked={checked} className="h-11 w-12 shrink-0 justify-center" {...props}>
    <View className={cn('h-7 justify-center rounded-full p-[3px] transition-colors', checked ? 'bg-brand' : 'bg-off')}>
      <Primitive.Thumb className={cn('size-[22px] rounded-full bg-white transition-transform', checked && 'translate-x-5')} />
    </View>
  </Primitive.Root>
)
