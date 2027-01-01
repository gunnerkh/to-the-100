// Test IDs of the health readings: the entry, all readings, change and delete (docs/design/health-numbers.md 12).

// On the Health numbers page (pillar-detail 19).
export const readingsAreaTestIds: readonly string[] = [
  'area.detail.readings.seeAll',
  'area.detail.reading.bloodPressure',
  'area.detail.readingAdd.bloodPressure',
  // Blood pressure from the health app (2b).
  'area.detail.reading.bloodPressure.target',
  'area.detail.reading.bloodPressure.unanswered',
  'area.detail.reading.bloodPressure.answer',
  // Leaving blood sugar out of the score, and back.
  'area.detail.reading.bloodSugar.leaveOut',
  'area.detail.reading.bloodSugar.addBack',
  'area.detail.state.leaveOutError',
]

export const healthNumbersTestIds: readonly string[] = [
  ...readingsAreaTestIds,
  'healthNumbers.add.back',
  'healthNumbers.add.title',
  'healthNumbers.add.top',
  'healthNumbers.add.bottom',
  'healthNumbers.add.when',
  'healthNumbers.add.next',
  'healthNumbers.add.sugarLeaveOut',
  'healthNumbers.add.state.leaveOutError',
  'healthNumbers.add.target.yes',
  'healthNumbers.add.target.no',
  'healthNumbers.add.save',
  'healthNumbers.when.sheet',
  'healthNumbers.when.option.today',
  'healthNumbers.when.option.yesterday',
  'healthNumbers.when.option.otherDay',
  'healthNumbers.when.done',
  // The calendar. Its days (`.day14`), years (`healthNumbers.when.year.y2025`) and months (`healthNumbers.when.month.m9`) depend on the date.
  ...['back', 'previous', 'month', 'next', 'chosen', 'done'].map((part) => `healthNumbers.when.calendar.${part}`),
  'healthNumbers.discard.button.keep',
  'healthNumbers.discard.button.confirm',
  ...['', '.back', '.title', '.add', '.label.helper', '.sugarLeftOut', '.state.loading', '.state.loadError', '.tryAgain'].map((part) => `healthNumbers.list${part}`),
  ...['bloodPressure', 'bloodSugar', 'cholesterol'].flatMap((number) => [
    `healthNumbers.list.section.${number}`,
    `healthNumbers.list.section.${number}.add`,
    `healthNumbers.list.section.${number}.showOlder`,
    `healthNumbers.list.reading.${number}.1`,
  ]),
  ...['', '.back', '.title', '.state.loadError', '.tryAgain', '.button.delete'].map((part) => `healthNumbers.edit${part}`),
  ...['', '.button.keep', '.button.confirm', '.state.error'].map((part) => `healthNumbers.delete${part}`),
  // The page of a blood pressure from the health app (2b).
  ...['', '.scroll', '.back', '.title', '.reading', '.numbersElsewhere', '.line.urgent', '.line.notChecked', '.line.doctor', '.yes', '.no', '.notSure', '.save', '.state.needAnswer', '.state.saveError', '.button.delete'].map((part) => `healthNumbers.imported${part}`),
]
