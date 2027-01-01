import { Redirect } from 'expo-router'
import { useWide } from '@/components/parts'

// The map itself is in _layout.tsx, because it stays in memory. On a computer it is always there.
export default function Map() {
  return useWide() ? <Redirect href="/" /> : null
}
