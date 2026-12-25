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

  it('the arc is the exact score: 65 and 68 differ, 100 is the whole ring, 0 has none', () => {
    expect(scoreArcFor(65)).toEqual({ start: 0, sweep: 234 })
    expect(scoreArcFor(68)?.sweep).toBeCloseTo(244.8)
    expect(scoreArcFor(100)).toEqual({ start: 0, sweep: 360 })
    expect(scoreArcFor(0)).toBeNull()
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
