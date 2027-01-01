import { entryChecks } from '@tothe100/core-health-numbers'
import { bloodPressureRanges } from '@tothe100/platform-health'

// platform-health has its own copy of the entry limits. They must stay the same.
it('the health app reader accepts the same blood pressure as the entry screen', () => {
  for (const part of ['systolic', 'diastolic'] as const) {
    const bands = entryChecks[part].mmHg
    expect(bloodPressureRanges[part]).toEqual({ min: bands?.blockBelow, max: bands?.blockAbove })
  }
})
