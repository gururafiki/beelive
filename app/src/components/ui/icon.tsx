// From React Native Reusables: a Lucide icon that takes its size and colour from classes
import type { LucideIcon, LucideProps } from 'lucide-react-native'
import { withUniwind } from 'uniwind'
import { cn } from '@/lib/utils'

const Styled = withUniwind(({ as: Lucide, ...props }: LucideProps & { as: LucideIcon }) => <Lucide {...props} />, {
  size: { fromClassName: 'className', styleProperty: 'width' },
  color: { fromClassName: 'className', styleProperty: 'color' },
})

export const Icon = ({ className, ...props }: LucideProps & { as: LucideIcon; className?: string }) => (
  <Styled strokeWidth={2.2} aria-hidden className={cn('size-5 text-brand', className)} {...props} />
)
