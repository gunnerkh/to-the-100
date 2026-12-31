/**
 * @jest-environment node
 */
import { createWipeState } from './wipeState'

const idle = { failedMode: null, isRetrying: false, mayEraseWait: false, needsRestart: false }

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
    expect(wipe.snapshot()).toEqual({ failedMode: 'deleteAccount', isRetrying: false, mayEraseWait: true, needsRestart: false })
    wipe.start('deleteAccount')
    expect(wipe.snapshot()).toEqual({ failedMode: 'deleteAccount', isRetrying: true, mayEraseWait: true, needsRestart: false })
    wipe.finish()
    expect(wipe.snapshot().needsRestart).toBe(true)
  })
})

describe('a wipe the person waits for (RF-158)', () => {
  it('is finished only once the photos are gone', () => {
    const wipe = createWipeState()
    const answerFiles = wipe.waitForFiles()
    wipe.start('signOut')
    wipe.finish()
    expect(wipe.snapshot().needsRestart).toBe(false)
    answerFiles(true)
    expect(wipe.snapshot().needsRestart).toBe(true)
  })

  it('has failed when a photo stays, by its own kind', () => {
    const wipe = createWipeState()
    const answerFiles = wipe.waitForFiles()
    wipe.start('signOut')
    wipe.finish()
    answerFiles(false)
    expect(wipe.snapshot()).toEqual({ failedMode: 'signOut', isRetrying: false, mayEraseWait: true, needsRestart: false })
    expect(wipe.includesFiles()).toBe(true)
  })
})

describe('whether a health erase may still wait to be sent (RF-183)', () => {
  const mayEraseWait = (wipe: ReturnType<typeof createWipeState>) => wipe.snapshot().mayEraseWait

  it.each([true, false])('answered before the failure: %s; Try again keeps the first answer, a new wipe asks again', (answer) => {
    const wipe = createWipeState()
    wipe.start('signOut')
    wipe.checkedErase(answer)
    expect(mayEraseWait(wipe)).toBe(false)
    wipe.fail()
    expect(mayEraseWait(wipe)).toBe(answer)
    wipe.retry()
    wipe.start('signOut')
    wipe.checkedErase(!answer)
    expect(mayEraseWait(wipe)).toBe(answer)
    wipe.fail()
    expect(mayEraseWait(wipe)).toBe(answer)
    wipe.reset()
    wipe.start('signOut')
    wipe.checkedErase(!answer)
    wipe.fail()
    expect(mayEraseWait(wipe)).toBe(!answer)
  })

  it('no answer: it can’t be told, so it may', () => {
    const wipe = createWipeState()
    wipe.start('signOut')
    wipe.fail()
    expect(mayEraseWait(wipe)).toBe(true)
  })

  it('an answer about an earlier wipe doesn’t count for the next one', () => {
    const wipe = createWipeState()
    wipe.start('signOut')
    wipe.checkedErase(false)
    wipe.finish()
    wipe.reset()
    wipe.start('signOut')
    wipe.fail()
    expect(mayEraseWait(wipe)).toBe(true)
  })

  it.each([true, false])('at the app start: %s, and it stays on the next try', (answer) => {
    const wipe = createWipeState()
    wipe.failAtStart('signOut', answer)
    expect(mayEraseWait(wipe)).toBe(answer)
    wipe.retry()
    wipe.failAtStart('signOut', !answer)
    expect(mayEraseWait(wipe)).toBe(answer)
  })
})

describe('a database that does not open at the app start (RF-191, MOB-006)', () => {
  const faults = ['keyMissing', 'damaged', 'needsUpdate', 'phoneFull'] as const
  const answers = [...faults, 'unknown', 'startOver', 'signOut'] as const

  it.each(faults.flatMap((fault) => answers.map((later) => [fault, later] as const)))('%s, then %s: the later answer shows', (fault, later) => {
    const wipe = createWipeState()
    wipe.failAtStart(fault, false)
    wipe.retry()
    wipe.failAtStart(later, false)
    expect(wipe.snapshot()).toMatchObject({ failedMode: later, isRetrying: false })
  })

  it('an unfinished wipe stays when a later start can’t tell', () => {
    const wipe = createWipeState()
    wipe.failAtStart('signOut', false)
    wipe.retry()
    wipe.failAtStart('unknown', false)
    expect(wipe.snapshot().failedMode).toBe('signOut')
  })
})
