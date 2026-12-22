import { act, render } from '@testing-library/react-native'
import type { AccountDeletionStartCheck } from '@tothe100/platform-sync'
import { AppState, type AppStateStatus } from 'react-native'
import { PendingDeleteReminder } from './components'
import { createPendingDeleteReminder } from './pendingDeleteReminder'

// The still-pending reminder and the foreground check (architecture 5.4.2 section 6; other-screens 3).

let mockPathname = '/'
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }))

let appStateListener: ((state: AppStateStatus) => void) | null = null
beforeEach(() => {
  mockPathname = '/'
  appStateListener = null
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void
    return { remove: jest.fn() } as never
  })
})

afterEach(() => jest.restoreAllMocks())

const setup = async ({ isDue = true, check = 'notDeleted' as AccountDeletionStartCheck } = {}) => {
  const reminder = createPendingDeleteReminder()
  const props = {
    isAccountOpen: true,
    isDue: jest.fn(async () => isDue),
    checkOnForeground: jest.fn(async () => check),
    onDeletedElsewhere: jest.fn(),
    onOpen: jest.fn(),
  }
  const view = await render(<PendingDeleteReminder reminder={reminder} {...props} />)
  return { reminder, props, view }
}

const flush = () => act(async () => undefined)

it('opens once when the start check said stillPending and it is due, on a tab first screen', async () => {
  const { reminder, props } = await setup()
  await act(async () => reminder.markStillPending())
  await flush()
  expect(props.onOpen).toHaveBeenCalledTimes(1)
})

it('not due today (already shown): nothing opens', async () => {
  const { reminder, props } = await setup({ isDue: false })
  await act(async () => reminder.markStillPending())
  await flush()
  expect(props.onOpen).not.toHaveBeenCalled()
})

it('waits while the account gate is not open (RF-126), and opens once it is', async () => {
  const { reminder, props, view } = await setup()
  await view.rerender(<PendingDeleteReminder reminder={reminder} {...props} isAccountOpen={false} />)
  await act(async () => reminder.markStillPending())
  await flush()
  expect(props.onOpen).not.toHaveBeenCalled()
  await view.rerender(<PendingDeleteReminder reminder={reminder} {...props} />)
  expect(props.onOpen).toHaveBeenCalledTimes(1)
})

it('waits over a check-in or Need help, and opens once back on a tab first screen', async () => {
  mockPathname = '/check-in'
  const { reminder, props, view } = await setup()
  await act(async () => reminder.markStillPending())
  await flush()
  expect(props.onOpen).not.toHaveBeenCalled()
  mockPathname = '/need-help'
  await view.rerender(<PendingDeleteReminder reminder={reminder} {...props} />)
  expect(props.onOpen).not.toHaveBeenCalled()
  mockPathname = '/me'
  await view.rerender(<PendingDeleteReminder reminder={reminder} {...props} />)
  await flush()
  expect(props.onOpen).toHaveBeenCalledTimes(1)
})

it('foreground: the account is gone, so notice, reset and Welcome', async () => {
  const { props } = await setup({ check: 'deleted' })
  await act(async () => appStateListener?.('active'))
  await flush()
  expect(props.checkOnForeground).toHaveBeenCalledTimes(1)
  expect(props.onDeletedElsewhere).toHaveBeenCalledTimes(1)
})

it('foreground: stillPending opens the reminder; a second foreground within 10 minutes asks nothing', async () => {
  const { props } = await setup({ check: 'stillPending' })
  await act(async () => appStateListener?.('active'))
  await flush()
  expect(props.onOpen).toHaveBeenCalledTimes(1)
  await act(async () => appStateListener?.('active'))
  await flush()
  expect(props.checkOnForeground).toHaveBeenCalledTimes(1)
})

it('no foreground check while the delete screen is open (it owns the flow)', async () => {
  mockPathname = '/delete-account'
  const { props } = await setup({ check: 'deleted' })
  await act(async () => appStateListener?.('active'))
  await flush()
  expect(props.checkOnForeground).not.toHaveBeenCalled()
})
