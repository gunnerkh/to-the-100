import type { ViewInstance } from 'react-native'

// From top to bottom, in the window.
export type Span = { top: number; bottom: number }

export const measureSpan = (view: Pick<ViewInstance, 'measureInWindow'> | null): Promise<Span | null> =>
  new Promise((resolve) => {
    if (!view) resolve(null)
    else view.measureInWindow((_x, top, _width, height) => resolve({ top, bottom: top + height }))
  })
