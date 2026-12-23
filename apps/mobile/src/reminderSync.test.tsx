import { createMemoryNotifier } from '@tothe100/platform-notifications'
import { act, render, waitFor } from '@testing-library/react-native'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { ReminderSync } from './components'

// Monday 30 Nov 2026, 15:00 (the harness clock); onboarding done on 20 Nov; check-in 20:00, review day Sunday.
const renderSync = async (setup: CheckInSetup = {}, isStopped = false) => {
  const notifier = createMemoryNotifier()
  const { Providers } = setUpCheckIn({ onboarding: { rhythm: { checkInTime: '20:00', reviewDay: 'sun', appLock: false } }, ...setup })
  await render(
    <Providers>
      <ReminderSync notifier={notifier} timeZone={() => 'Asia/Baku'} isStopped={() => isStopped} />
    </Providers>,
  )
  return notifier
}

const ids = (notifier: ReturnType<typeof createMemoryNotifier>) => notifier.waiting().map((reminder) => reminder.id)

describe('ReminderSync (NT1, NT2, weekly review 14)', () => {
  it("on start: today's check-in and the next review day", async () => {
    const notifier = await renderSync()
    await waitFor(() => expect(ids(notifier)).toContain('checkIn:2026-11-30'))
    expect(ids(notifier)).toContain('weeklyReview:2026-12-06')
  })

  it("a done check-in: no reminder today, tomorrow's waits", async () => {
    const notifier = await renderSync({ records: [checkInRecord('2026-11-30', { mood: 3, drinks: 0, doneAt: '2026-11-30T12:00:00.000Z' })] })
    await waitFor(() => expect(ids(notifier)).toContain('checkIn:2026-12-01'))
    expect(ids(notifier)).not.toContain('checkIn:2026-11-30')
  })

  it('score consent off: no review reminder', async () => {
    const notifier = await renderSync({ consent: false })
    await waitFor(() => expect(ids(notifier)).toContain('checkIn:2026-11-30'))
    expect(ids(notifier).some((id) => id.startsWith('weeklyReview:'))).toBe(false)
  })

  it('the reminder text is a neutral key only', async () => {
    const notifier = await renderSync()
    await waitFor(() => expect(notifier.waiting().length).toBeGreaterThan(0))
    expect(new Set(notifier.waiting().map((reminder) => reminder.bodyKey))).toEqual(new Set(['notifications.checkIn.body', 'notifications.weeklyReview.body']))
  })

  it('while a wipe runs or after it failed: nothing is planned (RF-145)', async () => {
    const notifier = await renderSync({}, true)
    await act(async () => undefined)
    expect(ids(notifier)).toEqual([])
  })
})
