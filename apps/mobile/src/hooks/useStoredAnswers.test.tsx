import { StorageError } from '@tothe100/platform-storage'
import { act, renderHook } from '@testing-library/react-native'
import { useRef } from 'react'
import type { HealthEraseGuard } from '../weeklyReviewStore'
import { useExternalReload } from './useExternalReload'
import { useStoredAnswers, type AnswersChange } from './useStoredAnswers'

// RF-165: a store with an erase count, as platform-storage does it: a save made on answers of an earlier count is refused.
const createPhone = (initial: string[]) => {
  const phone = {
    stored: initial,
    count: 0,
    saves: [] as string[][],
    failNext: false,
    failReads: 0,
    readHealthEraseCount: async () => phone.count,
    save: async (next: string[], { unlessHealthErasedSince }: HealthEraseGuard) => {
      if (phone.failNext) {
        phone.failNext = false
        throw new Error('disk full')
      }
      if (unlessHealthErasedSince !== phone.count) throw new StorageError('healthErased', 'erased')
      phone.stored = next
      phone.saves.push(next)
    },
    erase: () => {
      phone.stored = []
      phone.count += 1
    },
  }
  return phone
}
type Phone = ReturnType<typeof createPhone>

const read = async (phone: Phone) => {
  if (phone.failReads > 0) {
    phone.failReads -= 1
    throw new Error('not readable')
  }
  return phone.stored
}
const add = (item: string, dropAfterErase?: AnswersChange<Phone, string[]>['dropAfterErase']): AnswersChange<Phone, string[]> => ({
  apply: (items) => [...items, item],
  save: (phone, before, guard) => phone.save([...before, item], guard),
  dropAfterErase,
})
const remove = (item: string): AnswersChange<Phone, string[]> => {
  const apply = (items: string[]) => (items.includes(item) ? items.filter((other) => other !== item) : items)
  return { apply, save: (phone, before, guard) => phone.save(apply(before), guard) }
}

const open = async (initial: string[]) => {
  const phone = createPhone(initial)
  const { result } = await renderHook(() => useStoredAnswers<Phone, string[]>({ initial: [], read }))
  await act(async () => {
    result.current.storeRef.current = phone
    result.current.setStored({ answers: phone.stored, eraseCount: phone.count })
  })
  return { phone, result }
}

describe('without a delete', () => {
  it('quick changes are saved in order, once each, and nothing is lost', async () => {
    const { phone, result } = await open(['old'])
    await act(async () => {
      void result.current.commit(add('a'))
      void result.current.commit(add('b'))
      void result.current.commit(remove('old'))
    })
    expect(phone.saves).toEqual([['old', 'a'], ['old', 'a', 'b'], ['a', 'b']])
    expect(result.current).toMatchObject({ answers: ['a', 'b'], saveError: false })
  })

  it('a failed save shows what is stored, says so, and the next one clears it', async () => {
    const { phone, result } = await open(['old'])
    phone.failNext = true
    await act(async () => void (await result.current.commit(add('a')).catch(() => undefined)))
    expect(result.current).toMatchObject({ answers: ['old'], saveError: true })
    await act(async () => void (await result.current.commit(add('b'))))
    expect(result.current).toMatchObject({ answers: ['old', 'b'], saveError: false })
    expect(phone.stored).toEqual(['old', 'b'])
  })

  it('a change waiting behind a failed one is saved without it, as the screen shows', async () => {
    const { phone, result } = await open(['old'])
    phone.failNext = true
    await act(async () => {
      void result.current.commit(add('a')).catch(() => undefined)
      void result.current.commit(add('b'))
      void result.current.commit(remove('old'))
    })
    expect(phone.saves).toEqual([['old', 'b'], ['b']])
    expect(result.current).toMatchObject({ answers: ['b'], saveError: false })
    expect(phone.stored).toEqual(['b'])
  })
})

// A meal log adds food groups to the check-in, and a tap on a group saves the whole list.
describe('a save by another store whose read fails', () => {
  const saveMeal = async (failReads: number) => {
    const opened = await open(['vegetables'])
    const { phone, result } = opened
    await act(async () => {
      const meal = result.current.saveTogether(async () => {
        phone.stored = [...phone.stored, 'fruit']
        phone.failReads = failReads
        return 'saved'
      })
      expect(await meal).toBe('saved')
    })
    expect(result.current).toMatchObject({ answers: ['vegetables'], saveError: false })
    return opened
  }

  it("the next answer reads again first, so it keeps what the meal added", async () => {
    const { phone, result } = await saveMeal(1)
    await act(async () => {
      void result.current.commit(add('fish'))
      void result.current.commit(remove('vegetables'))
    })
    expect(phone.saves).toEqual([['vegetables', 'fruit', 'fish'], ['fruit', 'fish']])
    expect(result.current).toMatchObject({ answers: ['fruit', 'fish'], saveError: false })
  })

  it('still not readable: the answer is not saved and not shown, the message says so, and a later one works', async () => {
    const { phone, result } = await saveMeal(3)
    await act(async () => expect(await result.current.commit(add('fish')).catch(() => 'rejected')).toBe('rejected'))
    expect(phone.saves).toEqual([])
    expect(phone.stored).toEqual(['vegetables', 'fruit'])
    expect(result.current).toMatchObject({ answers: ['vegetables'], saveError: true })
    await act(async () => void (await result.current.commit(add('fish'))))
    expect(phone.stored).toEqual(['vegetables', 'fruit', 'fish'])
    expect(result.current).toMatchObject({ answers: ['vegetables', 'fruit', 'fish'], saveError: false })
  })

  it('two taps while it is not readable: the second is made on the stored answers, without the first', async () => {
    const { phone, result } = await saveMeal(3)
    await act(async () => {
      void result.current.commit(add('fish')).catch(() => undefined)
      void result.current.commit(add('nuts'))
    })
    expect(phone.saves).toEqual([['vegetables', 'fruit', 'nuts']])
    expect(result.current.answers).toEqual(['vegetables', 'fruit', 'nuts'])
  })

  it('a change to drop after an erase is dropped after that read too', async () => {
    const { phone, result } = await saveMeal(1)
    phone.erase()
    await act(async () => expect(await result.current.commit(add('done', true))).toBe(false))
    expect(phone.saves).toEqual([])
    expect(result.current).toMatchObject({ answers: [], saveError: false })
  })
})

describe("another phone's groups whose read fails", () => {
  const expectKept = async ({ phone, result }: Pick<Awaited<ReturnType<typeof open>>, 'phone' | 'result'>) => {
    expect(result.current).toMatchObject({ answers: ['vegetables'], saveError: false })
    await act(async () => void (await result.current.commit(add('fish'))))
    expect(phone.saves).toEqual([['vegetables', 'fruit', 'fish']])
    expect(result.current).toMatchObject({ answers: ['vegetables', 'fruit', 'fish'], saveError: false })
  }

  it('a failed reload: the next answer keeps them', async () => {
    const opened = await open(['vegetables'])
    opened.phone.stored = ['vegetables', 'fruit']
    opened.phone.failReads = 1
    await act(async () => expect(await opened.result.current.reload()).toBe(false))
    await expectKept(opened)
  })

  it('a failed read after a sync: the next answer keeps them', async () => {
    let pulled: () => void = () => undefined
    const phone = Object.assign(createPhone(['vegetables']), {
      onExternalChange: (listener: () => void) => {
        pulled = listener
        return () => undefined
      },
    })
    const { result } = await renderHook(() => {
      const stored = useStoredAnswers<Phone, string[]>({ initial: [], read })
      const storeRef = useRef<typeof phone | null>(phone)
      useExternalReload({ isReady: true, storeRef, localWrites: stored.localWrites, load: stored.readStored, apply: stored.setStored })
      return stored
    })
    await act(async () => {
      result.current.storeRef.current = phone
      result.current.setStored({ answers: phone.stored, eraseCount: phone.count })
    })
    phone.stored = ['vegetables', 'fruit']
    phone.failReads = 1
    await act(async () => pulled())
    expect(phone.failReads).toBe(0)
    await expectKept({ phone, result })
  })
})

describe('after a delete the screen has not heard of', () => {
  it('only the new changes are saved, also from several quick taps', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    await act(async () => {
      void result.current.commit(add('a'))
      void result.current.commit(add('b'))
    })
    expect(phone.saves).toEqual([['a'], ['a', 'b']])
    expect(result.current).toMatchObject({ answers: ['a', 'b'], saveError: false })
    // The next change is made on answers with the new count: one save.
    await act(async () => void (await result.current.commit(add('c'))))
    expect(phone.saves).toHaveLength(3)
  })

  it('a change that has nothing left to do is not saved', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    await act(async () => expect(await result.current.commit(remove('old'))).toBe(true))
    expect(phone.saves).toEqual([])
    expect(result.current).toMatchObject({ answers: [], saveError: false })
  })

  it('a change to drop is not saved and leaves the screen; later changes stay', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    let isSaved: boolean | undefined
    await act(async () => {
      void result.current.commit(add('a'))
      const done = result.current.commit(add('done', true))
      void result.current.commit(add('b'))
      isSaved = await done
    })
    expect(isSaved).toBe(false)
    expect(phone.stored).toEqual(['a', 'b'])
    expect(result.current).toMatchObject({ answers: ['a', 'b'], saveError: false })
  })

  it('a change to drop leaves the screen at the first new read, also while an earlier change is still being saved', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    const { save } = phone
    let shownDuringSave: string[] | undefined
    phone.save = async (next, guard) => {
      if (guard.unlessHealthErasedSince === phone.count) shownDuringSave ??= result.current.answersRef.current
      await save(next, guard)
    }
    await act(async () => {
      void result.current.commit(add('a'))
      void result.current.commit(add('done', true))
    })
    expect(shownDuringSave).toEqual(['a'])
  })

  it('a change that depends on another count is dropped only after an erase since that one', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    await act(async () => expect(await result.current.commit(add('meal', { since: 1 }))).toBe(true))
    expect(phone.stored).toEqual(['meal'])
    phone.erase()
    await act(async () => expect(await result.current.commit(add('meal', { since: 1 }))).toBe(false))
    expect(phone.stored).toEqual([])
  })

  it('and at once when the answers on screen are from after that erase', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    await act(async () => void (await result.current.commit(add('a'))))
    expect(result.current.eraseCountNow()).toBe(1)
    await act(async () => expect(await result.current.commit(add('week', { since: 0 }))).toBe(false))
    expect(result.current).toMatchObject({ answers: ['a'], saveError: false })
    expect(phone.stored).toEqual(['a'])
  })

  it('refused twice: a save error, and nothing old is stored or shown', async () => {
    const { phone, result } = await open(['old'])
    phone.erase()
    const { readHealthEraseCount } = phone
    // Another delete right after the count was read.
    phone.readHealthEraseCount = async () => {
      const count = await readHealthEraseCount()
      phone.erase()
      phone.readHealthEraseCount = readHealthEraseCount
      return count
    }
    await act(async () => expect(await result.current.commit(add('a')).catch(() => 'rejected')).toBe('rejected'))
    expect(result.current).toMatchObject({ answers: [], saveError: true })
    expect(phone.saves).toEqual([])
  })

  it('the erase count is read before the answers, so it is never newer than they are', async () => {
    const phone = createPhone(['old'])
    const readThenErase = async () => {
      const answers = phone.stored
      phone.erase()
      return answers
    }
    const { result } = await renderHook(() => useStoredAnswers<Phone, string[]>({ initial: [], read: readThenErase }))
    expect(await result.current.readStored(phone)).toEqual({ answers: ['old'], eraseCount: 0 })
  })
})
