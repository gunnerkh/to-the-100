import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, listSubflows, needsSeedLink, textWithSubflows } from './flows'
import { profileTestIds, profileTobaccoTestIds, unitTestIds } from './profileTestIds'
import { isValidTestId } from './testIds'

// Me → Profile and the units. The units are kept in secure storage, which on iPhone outlives clearState, so a flow that
// leaves a choice behind changes the unit of every number typed after it.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flows = listFlows(join(packageRoot, 'flows'))
const allFiles = [...flows, ...listSubflows(join(packageRoot, 'flows'))]
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
const fullText = (flow: (typeof flows)[number]) => textWithSubflows(flow.path, flow.text).join('\n')
const unitTap = /- tapOn:\n +id: (?:me\.language\.(?:weight|length)|area\.add\.unit)\./g
const listed = [...profileTestIds, ...profileTobaccoTestIds, ...unitTestIds]
// Put together from two variables, which the reader of the app's IDs doesn't follow: these are looked up in their components.
const isComposed = (testId: string) =>
  /^(me\.language\.(weight\.(kg|lb)|length\.(cm|ftIn))|profile\.edit\.(height\.field\.inches|sex\.answer\.(female|male|preferNotToSay)))$/.test(testId)

describe('Profile flows', () => {
  const profileFlows = flows.filter((flow) => flow.tags.includes('profile'))

  const textOf = (name: string) => profileFlows.find((flow) => flow.name === name)?.text ?? ''
  const row = (label: string, value: string) => `${label}, ${value}`
  const { t } = createI18n({ language: 'en' })

  it('none is pending, and only the one for weights from the health app needs a seed', () => {
    const withoutSeed = ['profile-alcohol-links.yaml', 'profile-alcohol-questions.yaml', 'profile-and-units.yaml', 'profile-tobacco.yaml', 'profile-weights-alcohol.yaml']
    expect(profileFlows.map((flow) => flow.name).sort()).toEqual([...withoutSeed, 'profile-weights-health-app.yaml'])
    expect(profileFlows.every((flow) => isRunnableByDefault(flow))).toBe(true)
    expect(profileFlows.filter((flow) => !needsSeedLink(flow)).map((flow) => flow.name).sort()).toEqual(withoutSeed)
  })

  it('selects only test IDs the app sets', () => {
    const ids = profileFlows.flatMap((flow) => extractTestIds(fullText(flow)))
    expect([...new Set(ids)].filter((testId) => !isComposed(testId) && !appHasTestId(appIds, testId))).toEqual([])
  })

  it('profile-and-units.yaml expects the strings from core-i18n', () => {
    const text = textOf('profile-and-units.yaml')
    const birthYear = t('onboarding.profile.birthYear')
    const height = t('onboarding.profile.height')
    const summary = (weightUnit: string, lengthUnit: string) => t('settings.language.summary', { language: 'English', weightUnit, lengthUnit })
    const expected = [
      ...[birthYear, height].map((label) => t('profile.rowEmptyA11y', { label })),
      row(birthYear, '1965'),
      row(birthYear, '1962'),
      row(height, t('onboarding.profile.heightValue', { value: '165' })),
      row(height, t('onboarding.profile.heightValue', { value: '167.6' })),
      ...[5, 6].map((inches) => row(height, t('settings.units.feetInches', { feet: 5, inches }))),
      summary('kg', 'cm'),
      summary('lb', 'ft'),
      summary('lb', 'cm'),
    ]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
  })

  it('profile-weights-alcohol.yaml expects the strings from core-i18n', () => {
    const text = textOf('profile-weights-alcohol.yaml')
    const weight = t('onboarding.profile.weight')
    const waist = t('pillar.body.waistToHeight.name')
    const alcohol = t('term.pillar.alcohol')
    const added = t('pillar.body.bmi.statusHidden', { date: '26 December' })
    const kg = t('onboarding.profile.weightValue', { value: '73' })
    const expected = [
      ...[weight, waist, alcohol].map((label) => t('profile.rowEmptyA11y', { label })),
      ...[added, kg].map((value) => row(weight, value)),
      ...[added, t('onboarding.profile.heightValue', { value: '90' })].map((value) => row(waist, value)),
      row(alcohol, t('onboarding.alcohol.noOrRarely')),
      row(alcohol, t('common.yes')),
      t('pillar.detail.notAddedYet'),
      t('profile.weights.deleteTitle'),
      t('profile.weights.deleted'),
      `${kg} · Saturday 26 December`,
    ]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
  })

  // A row is "<question>, <answer>", or "<question>, not added yet".
  it('the flows of the three alcohol questions expect the strings from core-i18n', () => {
    const questions = { days: t('alcoholQuestions.days.title'), usual: t('alcoholQuestions.usual.title'), most: t('alcoholQuestions.most.title') }
    const empty = Object.values(questions).map((label) => t('profile.rowEmptyA11y', { label }))
    const alcohol = t('term.pillar.alcohol')
    const expected: Record<string, string[]> = {
      'onboarding-alcohol-questions.yaml': [
        ...Object.values(questions),
        row(questions.days, '3'),
        row(questions.usual, t('alcoholQuestions.answer.two')),
        row(questions.most, t('alcoholQuestions.answer.three')),
        (t('checkIn.drinks.oneDrinkExamples').split('\n')[0] ?? '').replace(' | ', ', '),
        row(alcohol, t('common.yes')),
      ],
      'profile-alcohol-questions.yaml': [
        ...empty,
        row(questions.days, t('alcoholQuestions.answer.lessThan1')),
        row(questions.usual, t('alcoholQuestions.answer.upTo1')),
        row(questions.most, t('alcoholQuestions.answer.two')),
        row(alcohol, t('common.yes')),
        row(alcohol, t('onboarding.alcohol.noOrRarely')),
      ],
      'profile-alcohol-links.yaml': [questions.most, t('profile.rowEmptyA11y', { label: questions.days }), row(questions.most, t('alcoholQuestions.answer.fourTo5'))],
    }
    for (const [name, lines] of Object.entries(expected)) {
      const text = flows.find((flow) => flow.name === name)?.text ?? ''
      expect(lines.filter((line) => !flowMatchesText(text, line)), name).toEqual([])
    }
  })

  it('profile-weights-health-app.yaml expects the strings from core-i18n, and in the window only the health app text', () => {
    const text = textOf('profile-weights-health-app.yaml')
    const label = t('onboarding.profile.weight')
    const [newest, older] = ['74.6', '75.2'].map((value) => t('onboarding.profile.weightValue', { value }))
    const expected = [
      ...[newest, older, '27 December', '31 December 2025'].map((value) => row(label, value ?? '')),
      `${newest} · Sunday 27 December`,
      t('profile.weights.fromHealthApp'),
      t('profile.weights.deleteTitle'),
      t('profile.weights.deleteBodyHealthApp'),
    ]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
    expect(flowMatchesText(text, t('profile.weights.deleteBody'))).toBe(false)
  })

  it('profile-tobacco.yaml expects the strings from core-i18n, and shows the page without and with a running plan', () => {
    const text = textOf('profile-tobacco.yaml')
    const label = t('profile.tobacco.row')
    const expected = [
      row(label, t('onboarding.tobacco.never')),
      row(label, t('common.yes')),
      row(label, t('home.areas.quitPlan')),
      t('profile.tobacco.needAnswer'),
      t('profile.tobacco.planRunning'),
      t('profile.tobacco.quitting'),
    ]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
    const planStarts = text.indexOf('- runFlow: subflows/start-quit-plan.yaml')
    expect(text.indexOf('id: me.tobacco.save')).toBeLessThan(planStarts)
    expect(text.lastIndexOf('id: me.tobacco.save')).toBeGreaterThan(planStarts)
  })
})

describe('flows that choose a unit', () => {
  it('are profile-and-units.yaml only', () => {
    expect(flows.filter((flow) => fullText(flow).match(unitTap)).map((flow) => flow.name)).toEqual(['profile-and-units.yaml'])
  })

  it('remove the choice after the last one, and start no new setup', () => {
    const text = flows.find((flow) => flow.name === 'profile-and-units.yaml')?.text ?? ''
    const removes = text.indexOf('- runFlow: subflows/delete-account-confirm.yaml')
    expect(Math.max(...[...text.matchAll(unitTap)].map((match) => match.index))).toBeLessThan(removes)
    expect(text.slice(removes)).toContain('id: me.deleteAccount.state.done')
    expect(text.slice(removes)).not.toMatch(/- tapOn:|complete-onboarding/)
  })
})

describe('Profile and unit test IDs', () => {
  it('follow the convention, each once', () => {
    expect(listed.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(listed).size).toBe(listed.length)
  })

  it('are all set by the app', () => {
    expect(listed.filter((testId) => !isComposed(testId) && !appHasTestId(appIds, testId))).toEqual([])
    const component = (...path: string[]) => readFileSync(join(mobileSource, 'components', ...path), 'utf8')
    const unitChoice = component('UnitChoice', 'UnitChoice.tsx')
    expect(unitChoice).toContain('testID: `${testID}.${unit}`')
    expect(unitChoice).toContain("WeightUnit[] = ['kg', 'lb']")
    expect(unitChoice).toContain("LengthUnit[] = ['cm', 'ftIn']")
    const languageScreen = component('LanguageChoice', 'LanguageScreen.tsx')
    expect(['me.language.weight', 'me.language.length'].filter((testId) => !languageScreen.includes(`testID="${testId}"`))).toEqual([])
    expect(component('MeasureField', 'MeasureInput.tsx')).toContain('testID={`${testID}.inches`}')
    const choiceEntry = component('ProfileScreen', 'ProfileChoiceEntry.tsx')
    expect(choiceEntry).toContain('testID={`${testID}.answer.${id}`}')
    expect(['female', 'male', 'preferNotToSay'].filter((id) => !choiceEntry.includes(`, '${id}']`))).toEqual([])
  })

  it('every flow uses only listed ones', () => {
    const own = /^((tabs\.)?me\.profile|me\.(weights|waists|tobacco|alcohol)|profile\.edit|me\.language\.(weight|length))(\.|$)/
    for (const flow of allFiles) {
      expect(extractTestIds(flow.text).filter((testId) => own.test(testId) && !listed.includes(testId)), flow.name).toEqual([])
    }
  })
})
