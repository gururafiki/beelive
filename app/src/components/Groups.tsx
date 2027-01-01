// The topics, such as "Schools" and "Safety", as closed sections with some of our numbers in each
import { Fragment, type ReactNode } from 'react'
import { View } from 'react-native'
import { data, type Metric } from '@/data'
import { Fold } from './parts'

export function Groups({ of, about, value, first, children }: {
  of: (metric: Metric, id: string) => boolean // these numbers
  about?: (ids: string[]) => string // what is inside, if that isn't everything
  value?: (ids: string[]) => string
  first?: (group: string) => ReactNode // something else on top
  children: (id: string) => ReactNode
}) {
  const { groups, metrics } = data.catalogue
  return Object.entries(groups).map(([group, { name, about: all, more }]) => {
    const ids = Object.keys(metrics).filter((id) => metrics[id].group === group && of(metrics[id], id)).sort((a, b) => Number(!!metrics[a].more) - Number(!!metrics[b].more))
    return ids.length > 0 && (
      <Fold key={group} name={name} value={value?.(ids)} about={about?.(ids) ?? [group === 'prices' && 'Each type of home and its price trend', all, more].filter(Boolean).join(', ').replace(', C', ', c')}>
        {first?.(group)}
        <View>{ids.map((id) => <Fragment key={id}>{children(id)}</Fragment>)}</View>
      </Fold>
    )
  })
}
