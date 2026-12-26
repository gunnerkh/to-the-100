import { act, fireEvent, screen } from '@testing-library/react-native'
import { Stack, useRouter } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import AddEntryRoute from './app/add/[question]'
import { setUpAreasToAdd } from './areasToAddTestHarness'
import { openTestDatabase } from './sync/testDatabase'

// Where /add/<question> goes afterwards (home-and-pillars, A5), with the real route and router.

// RF-120: sql.js compiles its WebAssembly on the first open.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})

// renderRouter turns fake timers on.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}

const start = async (initialUrl: string) => {
  const app = await setUpAreasToAdd()
  const Layout = () => (
    <app.Providers>
      <Stack screenOptions={{ headerShown: false }} />
    </app.Providers>
  )
  const Area = () => {
    const router = useRouter()
    return <Text testID="open" onPress={() => router.push('/add/closePeople')} />
  }
  const router = await renderRouter({ _layout: Layout, index: () => <Text>Home</Text>, area: Area, 'add/[question]': AddEntryRoute }, { initialUrl })
  await settle()
  return { ...app, path: () => router.getPathname() }
}

describe('/add/<question>', () => {
  it('goes back to the page it was opened from, after Back and after a save', async () => {
    const app = await start('/area')
    await press('open')
    expect(app.path()).toBe('/add/closePeople')
    await press('area.add.back')
    expect(app.path()).toBe('/area')
    await press('open')
    await press('area.add.answer.1to2')
    expect(app.path()).toBe('/area')
    expect(await app.periodic()).toHaveLength(1)
  })

  it.each(['area.add.back', 'area.add.answer.1to2'])('from a link, %s leads Home', async (testID) => {
    const app = await start('/add/closePeople')
    await press(testID)
    expect(app.path()).toBe('/')
  })

  it.each(['alcohol', 'sleep'])('/add/%s is not a question yet: Home', async (question) => {
    const app = await start(`/add/${question}`)
    expect(app.path()).toBe('/')
  })
})
