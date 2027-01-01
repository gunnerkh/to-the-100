import type { FocusRef } from '../../accessibilityFocus'
import type { AreaLink } from '../../areaLink'

export type OpenAreaLink = (link: AreaLink) => void

// The Connect step or Connected data, with the link that was tapped, so focus can go back to it.
export type OpenHealthScreen = (to: 'connectHealth' | 'connectedData', link: FocusRef) => void
