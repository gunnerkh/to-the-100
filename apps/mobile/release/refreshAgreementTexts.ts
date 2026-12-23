import { readAgreementChecksums, readAgreementFiles, writeAgreementRefresh } from './agreementFiles'
import { currentAgreementFiles, planAgreementRefresh } from './agreementTexts'

// `pnpm --filter @tothe100/mobile agreements:refresh`. A Jest file only because the texts load through the app's own
// packages; its name keeps it out of every normal test run. Look at the change in git before you commit it.
it('writes the draft copies and any new published copy', () => {
  const plan = planAgreementRefresh(readAgreementFiles(), readAgreementChecksums(), currentAgreementFiles())
  writeAgreementRefresh(plan)
  process.stdout.write(`Agreement copies written: ${Object.keys(plan.writes).join(', ') || 'none'}\n`)
  expect(plan.problems).toEqual([])
})
