import type * as PhotoFakeStore from './photoFakeStore'
import type * as PhotoFiles from './photoFiles'
import { render, screen, waitFor } from '@testing-library/react-native'
import { ImageManipulator } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { Text as MockText } from 'react-native'
import PhotoFakeRoute from './app/debug/photo-fake'
import { cacheUri, phoneFiles } from './fileSystemTestHarness'
import { plainPhoto } from './jpegTestHarness'
import { deserializePhotoFake, noPhotoFake, parsePhotoFakeLink, serializePhotoFake } from './photoFake'
import { appPhotoFake, storePhotoFake } from './photoFakeStore'
import { clearPhotoFiles } from './photoFiles'
import { createDeviceSnapCapture } from './snapServices'

// tothe100://debug/photo-fake (RF-158, MT-BE-11 and MT-BE-12): a seeded development build can make deleting or cleaning a
// meal photo fail. No other build reads or writes it.

const mockStored = new Map<string, string>()
const mockOpened = jest.fn()
jest.mock('expo-sqlite/kv-store', () => ({
  SQLiteStorage: jest.fn(() => {
    mockOpened()
    return {
      getItemSync: (key: string) => mockStored.get(key) ?? null,
      setItem: async (key: string, value: string) => void mockStored.set(key, value),
    }
  }),
}))

let mockParams: Record<string, string> = {}
const mockReplace = jest.fn()
jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => <MockText testID="test.redirect">{href}</MockText>,
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: mockReplace }),
}))

jest.mock('expo-image-picker', () => ({ requestCameraPermissionsAsync: jest.fn(), launchCameraAsync: jest.fn() }))
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: { manipulate: jest.fn() } }))

const devGlobal = globalThis as unknown as { __DEV__: boolean }
const originalDev = devGlobal.__DEV__
const originalFlag = process.env.EXPO_PUBLIC_E2E_SEED

const setBuild = (isDev: boolean, flag: string | undefined) => {
  devGlobal.__DEV__ = isDev
  if (flag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
  else process.env.EXPO_PUBLIC_E2E_SEED = flag
}

const photo = `${cacheUri}ImagePicker/full.jpg`

beforeEach(() => {
  setBuild(true, '1')
  mockStored.clear()
  mockOpened.mockClear()
  mockReplace.mockClear()
  phoneFiles.contents.clear()
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: true } as never)
  jest.mocked(ImagePicker.launchCameraAsync).mockImplementation(async () => {
    phoneFiles.contents.set(photo, plainPhoto)
    return { canceled: false, assets: [{ uri: photo, width: 4000, height: 3000 }] } as never
  })
  const context = {
    resize: () => context,
    renderAsync: async () => ({ saveAsync: async () => ({ base64: plainPhoto }), release: () => undefined }),
    release: () => undefined,
  }
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(context as never)
})

afterEach(() => setBuild(originalDev, originalFlag))

describe('the link', () => {
  it.each([
    [{ photoDelete: 'fail' }, { isDeleteFailing: true, isCleanFailing: false }],
    [{ photoClean: 'fail' }, { isDeleteFailing: false, isCleanFailing: true }],
    [{ photoDelete: 'fail', photoClean: 'fail' }, { isDeleteFailing: true, isCleanFailing: true }],
    [{ photoDelete: 'work' }, noPhotoFake],
  ])('reads %j', (params, fake) => {
    expect(parsePhotoFakeLink(params)).toEqual(fake)
    expect(deserializePhotoFake(serializePhotoFake(fake))).toEqual(fake)
  })

  it.each([[{}], [{ photoDelete: 'maybe' }], [{ photoDelete: ['fail', 'work'] }], [{ photoDelete: 'fail', photoSend: 'fail' }]])('refuses %j', (params) => {
    expect(parsePhotoFakeLink(params)).toBeNull()
  })

  it.each([null, 'not json', 'null', '{"isDeleteFailing":"yes"}'])('nothing fails when %s is stored', (stored) => {
    expect(deserializePhotoFake(stored)).toEqual(noPhotoFake)
  })
})

describe('the route', () => {
  it('stores the link and goes to Home', async () => {
    mockParams = { photoDelete: 'fail' }
    await render(<PhotoFakeRoute />)
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'))
    expect(appPhotoFake()).toEqual({ isDeleteFailing: true, isCleanFailing: false })
  })

  it('stays with an error on a wrong link', async () => {
    mockParams = { photoDelete: 'off' }
    await render(<PhotoFakeRoute />)
    expect(await screen.findByTestId('debug.photoFake.state.error')).toBeTruthy()
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it.each([
    [false, '1'],
    [true, undefined],
  ])('__DEV__ %s and the seed flag %s: only Home, nothing stored', async (isDev, flag) => {
    setBuild(isDev, flag)
    mockParams = { photoDelete: 'fail' }
    await render(<PhotoFakeRoute />)
    expect(screen.getByTestId('test.redirect')).toHaveTextContent('/')
    expect(mockStored.size).toBe(0)
  })
})

describe('what it does', () => {
  it('nothing fails by default', async () => {
    expect(await createDeviceSnapCapture().takePhoto()).toMatchObject({ status: 'ok', photo: { isFileLeft: false } })
    expect(phoneFiles.contents.size).toBe(0)
  })

  it('photoDelete=fail: the file really stays, also after a restart, until it is turned off', async () => {
    await storePhotoFake({ isDeleteFailing: true, isCleanFailing: false })
    expect(await createDeviceSnapCapture().takePhoto()).toMatchObject({ status: 'ok', photo: { isFileLeft: true } })
    jest.isolateModules(() => {
      expect(jest.requireActual<typeof PhotoFiles>('./photoFiles').clearPhotoFiles()).toBe(false)
    })
    expect(phoneFiles.contents.has(photo)).toBe(true)
    await storePhotoFake(noPhotoFake)
    expect(clearPhotoFiles()).toBe(true)
    expect(phoneFiles.contents.size).toBe(0)
  })

  it('photoDelete=fail with no photo on the phone: nothing is left, so nothing is said', async () => {
    await storePhotoFake({ isDeleteFailing: true, isCleanFailing: false })
    expect(clearPhotoFiles()).toBe(true)
  })

  it('photoClean=fail: the photo is not used, and its file goes', async () => {
    await storePhotoFake({ isDeleteFailing: false, isCleanFailing: true })
    expect(await createDeviceSnapCapture().takePhoto()).toEqual({ status: 'failed' })
    expect(phoneFiles.contents.size).toBe(0)
  })

  it.each([
    [false, '1'],
    [true, undefined],
  ])('__DEV__ %s and the seed flag %s: a stored fake is never read', async (isDev, flag) => {
    await storePhotoFake({ isDeleteFailing: true, isCleanFailing: true })
    setBuild(isDev, flag)
    jest.isolateModules(() => {
      mockOpened.mockClear()
      const store = jest.requireActual<typeof PhotoFakeStore>('./photoFakeStore')
      expect(store.appPhotoFake()).toEqual(noPhotoFake)
      expect(mockOpened).not.toHaveBeenCalled()
    })
    expect(await createDeviceSnapCapture().takePhoto()).toMatchObject({ status: 'ok', photo: { isFileLeft: false } })
  })
})
