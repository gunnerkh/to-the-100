import { scoreRing } from './consts'
import { ringRadiusFor, scoreArcFor, segmentArcsFor, sunRadiusFor } from './scoreSun'

const layouts = ['default', 'large'] as const

describe('the score sun (Morning Garden tokens)', () => {
  it('has the drawn sizes', () => {
    expect(ringRadiusFor(160)).toBe(70)
    // look-a.html draws the sun of a score of 22, 68 and 95 with these radii, on a ring of 70.
    expect(sunRadiusFor(22, 160)).toBeCloseTo(43.5, 0)
    expect(sunRadiusFor(68, 160)).toBeCloseTo(50.9, 0)
    expect(sunRadiusFor(95, 160)).toBeCloseTo(55.2, 0)
  })

  it.each(layouts)('%s: the sun is never smaller than its number, and never touches the ring', (layout) => {
    const { size, numberSize } = scoreRing[layout]
    for (let score = 0; score <= 100; score += 1) {
      // A digit of the system fonts at weight 600 is at most 0.65 of the size wide and 0.72 tall.
      const corner = Math.hypot((String(score).length * 0.65 * numberSize) / 2, (0.72 * numberSize) / 2)
      expect(sunRadiusFor(score, size)).toBeGreaterThanOrEqual(corner)
      expect(sunRadiusFor(score, size)).toBeLessThan(ringRadiusFor(size) - scoreRing.stroke / 2)
    }
  })

  it.each(layouts)('%s: what shows of the arc, round ends included, is the exact score', (layout) => {
    const { size } = scoreRing[layout]
    const cap = (scoreRing.stroke / 2 / ringRadiusFor(size)) * (180 / Math.PI)
    for (const score of [1, 2, 3, 65, 68, 98, 99, 100]) {
      const arc = scoreArcFor(score, size)
      if (!arc) throw new Error('no arc')
      const end = arc.isRound ? cap : 0
      expect(arc.start - end).toBeCloseTo(0)
      expect(arc.start + arc.sweep + end).toBeCloseTo(score * 3.6)
      expect(arc.sweep).toBeGreaterThan(0)
    }
    expect([1, 98, 99, 100].map((score) => scoreArcFor(score, size)?.isRound)).toEqual([false, true, true, false])
    expect(scoreArcFor(100, size)).toMatchObject({ start: 0, sweep: 360 })
    expect(scoreArcFor(0, size)).toBeNull()
  })

  it.each(layouts)('%s: the building ring has 11 equal pieces with 2 pt between them', (layout) => {
    const { size } = scoreRing[layout]
    const arcs = segmentArcsFor(11, size)
    expect(arcs).toHaveLength(11)
    const gap = (arcs[1]?.start ?? 0) - ((arcs[0]?.start ?? 0) + (arcs[0]?.sweep ?? 0))
    expect((gap / 360) * 2 * Math.PI * ringRadiusFor(size)).toBeCloseTo(2)
    expect(arcs.reduce((sum, arc) => sum + arc.sweep + gap, 0)).toBeCloseTo(360)
  })
})
