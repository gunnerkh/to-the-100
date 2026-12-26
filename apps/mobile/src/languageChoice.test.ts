/**
 * @jest-environment node
 */
import type { SupportedLanguage } from '@tothe100/core-i18n'
import { createLanguageSetting, readLanguageChoice } from './languageChoice'
import { languageChoiceKey } from './sync/localDataWipe'

const setUp = ({ stored, phone = 'en', isReadable = true }: { stored?: string; phone?: SupportedLanguage; isReadable?: boolean } = {}) => {
  const secure = new Map<string, string>(stored === undefined ? [] : [[languageChoiceKey, stored]])
  const state = { phone, isReadable, isWritable: true }
  const languages: SupportedLanguage[] = []
  const read = (key: string) => {
    if (!state.isReadable) throw new Error('keychain')
    return secure.get(key) ?? null
  }
  const store = {
    getItem: jest.fn(async (key: string) => read(key)),
    setItem: jest.fn(async (key: string, value: string) => {
      if (!state.isWritable) throw new Error('keychain')
      secure.set(key, value)
    }),
  }
  const start = () => createLanguageSetting({ store, readNow: read, phoneLanguage: () => state.phone, onLanguage: (language) => languages.push(language) })
  return { secure, state, store, languages, start, saved: () => secure.get(languageChoiceKey) }
}

describe('the language choice', () => {
  it('without a choice it follows the phone, and nothing is stored', () => {
    const { start, saved } = setUp({ phone: 'ja' })
    const setting = start()
    expect([setting.choice(), setting.language()]).toEqual([null, 'ja'])
    expect(saved()).toBeUndefined()
  })

  it('a choice wins over the phone, applies without a restart, and is there at the next start', async () => {
    const { start, saved, languages } = setUp()
    await start().choose('az')
    expect(languages).toEqual(['az'])
    expect(saved()).toBe('az')
    const next = start()
    expect([next.choice(), next.language()]).toEqual(['az', 'az'])
  })

  it("the phone's own language can be chosen: it is stored, and no longer follows the phone", async () => {
    const { start, state, saved } = setUp({ phone: 'en' })
    await start().choose('en')
    expect(saved()).toBe('en')
    state.phone = 'ja'
    expect(start().language()).toBe('en')
  })

  it('back in the app: follows the phone without storing it, but never over a choice', async () => {
    const { start, state, languages, saved } = setUp()
    const setting = start()
    state.phone = 'ja'
    await setting.refresh()
    expect(languages).toEqual(['ja'])
    expect([setting.choice(), saved()]).toEqual([null, undefined])
    await setting.choose('az')
    state.phone = 'en'
    await setting.refresh()
    expect(setting.language()).toBe('az')
  })

  it('storage that can not be read at the start is read again later', async () => {
    const { start, state, languages } = setUp({ stored: 'az', isReadable: false })
    const setting = start()
    expect(setting.language()).toBe('en')
    await setting.refresh()
    expect(setting.language()).toBe('en')
    state.isReadable = true
    await setting.refresh()
    expect([setting.choice(), languages]).toEqual(['az', ['az']])
  })

  it('a choice made while that later read runs wins', async () => {
    const { start, state } = setUp({ stored: 'az', isReadable: false })
    const setting = start()
    state.isReadable = true
    const reading = setting.refresh()
    await Promise.all([setting.choose('ja'), reading])
    expect([setting.choice(), setting.language()]).toEqual(['ja', 'ja'])
  })

  it('two choices in a row: the last one is stored, also when its write is the faster one', async () => {
    const { start, store, secure, saved } = setUp()
    store.setItem.mockImplementationOnce(async (key, value) => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      secure.set(key, value)
    })
    const setting = start()
    await Promise.all([setting.choose('az'), setting.choose('ja')])
    expect(saved()).toBe('ja')
  })

  it('a choice that can not be saved changes nothing: the old language stays, now and at the next start', async () => {
    const { start, state, saved, languages } = setUp({ stored: 'ja' })
    const setting = start()
    state.isWritable = false
    await expect(setting.choose('az')).rejects.toThrow('keychain')
    expect([setting.choice(), setting.language(), languages, saved()]).toEqual(['ja', 'ja', [], 'ja'])
    expect(start().language()).toBe('ja')
    state.isWritable = true
    await setting.choose('az')
    expect([setting.language(), saved()]).toEqual(['az', 'az'])
  })

  it('a first choice that can not be saved leaves no choice: the app still follows the phone', async () => {
    const { start, state } = setUp({ phone: 'en' })
    const setting = start()
    state.isWritable = false
    await expect(setting.choose('az')).rejects.toThrow('keychain')
    state.phone = 'ja'
    await setting.refresh()
    expect([setting.choice(), setting.language()]).toEqual([null, 'ja'])
  })

  it('after a wipe the language stays on the screen, not in storage, until a new setup begins', async () => {
    const { start, secure, saved, languages } = setUp({ stored: 'az' })
    const setting = start()
    secure.clear()
    setting.forgetSaved()
    await setting.refresh()
    expect([setting.language(), languages, saved()]).toEqual(['az', [], undefined])
    expect(start().language()).toBe('en')
    await setting.keep()
    expect(saved()).toBe('az')
  })

  it('keep writes nothing when nothing changed, or without a choice', async () => {
    const { start, store } = setUp({ stored: 'az' })
    await start().keep()
    const other = setUp()
    const setting = other.start()
    setting.forgetSaved()
    await setting.keep()
    expect(store.setItem).not.toHaveBeenCalled()
    expect(other.store.setItem).not.toHaveBeenCalled()
  })

  it.each(['ru', 'AZ', '', 'phone'])('a stored value it does not know (%j) reads as no choice', async (stored) => {
    const { start, store } = setUp({ stored })
    expect(start().choice()).toBeNull()
    expect(await readLanguageChoice(store)).toBeNull()
  })
})
