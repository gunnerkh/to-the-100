import { describe, expect, it } from 'vitest'
import { az } from '../consts/az'
import { en } from '../consts/en'
import { ja } from '../consts/ja'

// A save refused because of the health agreement (RF-250; signed by Dr. Fatima, 1 January 2027).
describe('common.notSaved', () => {
  it('the signed English, word for word', () => {
    expect(en.common.notSaved).toEqual({
      healthOff: "That wasn't saved, because health information is off.",
      agreementNeeded: "That wasn't saved. Answer the health agreement first.",
      updateFirst: "That wasn't saved. Update the app first, then answer the health agreement.",
    })
  })

  it('never "Try again": it can not work there', () => {
    const texts = [en, az, ja].flatMap(({ common }) => Object.values(common.notSaved))
    expect(texts).toHaveLength(9)
    expect(texts.filter((text) => /try again|yenidən cəhd|もう一度/i.test(text))).toEqual([])
  })
})
