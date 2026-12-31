import { useStoreRead } from '../../hooks'
import type { PastReadingsStore } from '../../pastReadings'
import { WhatCountsSection, type WhatCountsSectionProps } from './WhatCountsSection'

export type ReadingsWhatCountsProps = Omit<WhatCountsSectionProps, 'records' | 'imported'> & {
  openReadingsStore: () => Promise<PastReadingsStore>
}

// Slot E of Health numbers, with the values. After a failed read the rows show everything but the value.
export const ReadingsWhatCounts = ({ openReadingsStore, ...props }: ReadingsWhatCountsProps) => {
  const { data } = useStoreRead(openReadingsStore, 'pastReadings')
  return <WhatCountsSection {...props} records={data?.records} imported={data?.imported} />
}
