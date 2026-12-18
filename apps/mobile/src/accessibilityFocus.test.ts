import { AccessibilityInfo } from 'react-native'
import { focusNow, focusOn, type FocusRef, type FocusTarget } from './accessibilityFocus'

// No native views here: findNodeHandle answers a node for anything with a `node` field and null for the rest, so a
// ref can stand for a view that is on the screen or one that is not.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { node?: number } | null) => instance?.node ?? null },
    jest.requireActual('react-native'),
  ),
)

const refTo = (node: number | null): FocusRef => ({ current: { node } as unknown as FocusTarget })
const emptyRef: FocusRef = { current: null }

describe('accessibility focus', () => {
  let focus: jest.SpyInstance
  let frames: FrameRequestCallback[]
  let frame: jest.SpyInstance

  beforeEach(() => {
    // The React Native preset's setAccessibilityFocus is already a jest.fn that keeps its calls across tests.
    focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    focus.mockClear()
    frames = []
    frame = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback))
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const runFrames = () => frames.splice(0).forEach((callback) => callback(0))

  it('focusOn moves focus one frame later and returns the frame', () => {
    const id = focusOn(refTo(7))

    expect(frame).toHaveBeenCalledTimes(1)
    expect(id).toBe(1)
    expect(focus).not.toHaveBeenCalled()
    runFrames()
    expect(focus).toHaveBeenCalledWith(7)
  })

  it('focusOn falls back when the first ref has no node', () => {
    focusOn(emptyRef, refTo(9))
    runFrames()
    expect(focus).toHaveBeenCalledWith(9)

    focus.mockClear()
    focusOn(refTo(null), refTo(9))
    runFrames()
    expect(focus).toHaveBeenCalledWith(9)
  })

  it('focusOn prefers the first ref when it has a node', () => {
    focusOn(refTo(7), refTo(9))
    runFrames()
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledWith(7)
  })

  it('focusOn does nothing when neither ref has a node', () => {
    focusOn(emptyRef, refTo(null))
    focusOn(emptyRef)
    runFrames()
    expect(focus).not.toHaveBeenCalled()
  })

  it('focusNow moves focus at once, with the same fallback', () => {
    focusNow(emptyRef, refTo(9))
    expect(frame).not.toHaveBeenCalled()
    expect(focus).toHaveBeenCalledWith(9)

    focusNow(emptyRef)
    expect(focus).toHaveBeenCalledTimes(1)
  })
})
