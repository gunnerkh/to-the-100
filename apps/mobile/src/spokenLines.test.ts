import { spokenLines } from './spokenLines'

it('puts one full stop between lines, also after a line that is a sentence', () => {
  expect(spokenLines(['Blood pressure', "The numbers aren't on this phone.", null, 'Yes'])).toBe("Blood pressure. The numbers aren't on this phone. Yes")
  expect(spokenLines(['血圧', 'このスマートフォンにはありません。', 'はい'])).toBe('血圧. このスマートフォンにはありません。 はい')
  expect(spokenLines([undefined, null])).toBe('')
})
