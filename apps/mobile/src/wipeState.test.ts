/**
 * @jest-environment node
 */
import { createWipeState } from './wipeState'

const idle = { failedMode: null, isRetrying: false, needsRestart: false }

describe('who starts the app again after a wipe (RF-145)', () => {
  it('a silent wipe that works: the root layout', () => {
    const wipe = createWipeState()
    wipe.start('deleteAccount')
    expect(wipe.snapshot()).toEqual(idle)
    wipe.finish()
    expect(wipe.snapshot()).toEqual({ ...idle, needsRestart: true })
    wipe.reset()
    expect(wipe.snapshot()).toEqual(idle)
    expect(wipe.isActive()).toBe(false)
  })

  it('a deletion that works with its screen open: that screen, or the root layout once it has gone', () => {
    const wipe = createWipeState()
    const release = wipe.claimRestart()
    wipe.start('deleteAccount')
    wipe.finish()
    expect(wipe.snapshot().needsRestart).toBe(false)
    release()
    expect(wipe.snapshot().needsRestart).toBe(true)
  })

  it('after a failure: the root layout, also with the screen open', () => {
    const wipe = createWipeState()
    wipe.claimRestart()
    wipe.start('deleteAccount')
    wipe.fail()
    expect(wipe.snapshot()).toEqual({ failedMode: 'deleteAccount', isRetrying: false, needsRestart: false })
    wipe.start('deleteAccount')
    expect(wipe.snapshot()).toEqual({ failedMode: 'deleteAccount', isRetrying: true, needsRestart: false })
    wipe.finish()
    expect(wipe.snapshot().needsRestart).toBe(true)
  })
})

describe('a wipe the person waits for (RF-158)', () => {
  it('is finished only once the photos are gone', () => {
    const wipe = createWipeState()
    const answerPhotos = wipe.waitForPhotos()
    wipe.start('signOut')
    wipe.finish()
    expect(wipe.snapshot().needsRestart).toBe(false)
    answerPhotos(true)
    expect(wipe.snapshot().needsRestart).toBe(true)
  })

  it('has failed when a photo stays, by its own kind', () => {
    const wipe = createWipeState()
    const answerPhotos = wipe.waitForPhotos()
    wipe.start('signOut')
    wipe.finish()
    answerPhotos(false)
    expect(wipe.snapshot()).toEqual({ failedMode: 'signOut', isRetrying: false, needsRestart: false })
    expect(wipe.includesPhotos()).toBe(true)
  })
})
