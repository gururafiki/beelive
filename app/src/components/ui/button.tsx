// From React Native Reusables, with our own styles
import { cva, type VariantProps } from 'class-variance-authority'
import { Pressable, type PressableProps } from 'react-native'
import { cn } from '@/lib/utils'
import { TextClass } from './text'

const styles = cva('shrink-0 flex-row items-center justify-center gap-1.5 active:opacity-80', {
  variants: {
    variant: { default: 'bg-brand', outline: 'border-2 border-brand', white: 'bg-white', mint: 'bg-mint' },
    size: { default: 'h-14 rounded-[18px] px-5', pill: 'h-11 rounded-full px-4', round: 'size-11 rounded-full' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})
const words = { default: 'text-white', outline: 'text-brand', white: 'text-brand', mint: 'text-brand' }

export const Button = ({ className, variant, size, ...props }: PressableProps & VariantProps<typeof styles> & { className?: string }) => (
  <TextClass.Provider value={cn('font-strong', size === 'default' || !size ? 'text-[17px]' : 'text-[16px]', words[variant ?? 'default'])}>
    <Pressable role="button" className={cn(styles({ variant, size }), className)} {...props} />
  </TextClass.Provider>
)
