// From React Native Reusables, with our own styles
import { cva, type VariantProps } from 'class-variance-authority'
import { createContext, useContext } from 'react'
import { Text as RNText, type TextProps } from 'react-native'
import { cn } from '@/lib/utils'

const styles = cva('font-body text-[16.5px] leading-[1.3] text-ink', {
  variants: {
    variant: {
      title: 'font-heading text-[29px] leading-[1.08]',
      big: 'font-heading text-[21px] leading-[1.2]',
      head: 'font-strong leading-[1.25]',
      body: 'text-[15px]',
      soft: 'text-[14px] leading-[1.25] text-soft',
    },
  },
})

export const TextClass = createContext('')

export const Text = ({ className, variant, ...props }: TextProps & VariantProps<typeof styles>) => (
  <RNText role={variant === 'title' || variant === 'head' ? 'heading' : undefined} className={cn(styles({ variant }), useContext(TextClass), className)} {...props} />
)
