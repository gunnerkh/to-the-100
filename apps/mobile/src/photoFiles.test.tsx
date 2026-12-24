import type * as PhotoFiles from './photoFiles'
import { en } from '@tothe100/core-i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ImageManipulator } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import type { AiExtractClient } from './aiExtractClient'
import { setUpCheckIn } from './checkInTestHarness'
import { MealLogProvider, SnapScreen } from './components'
import { createFakeAiExtractClient } from './fakeAiExtractClient'
import { cacheUri, phoneFiles } from './fileSystemTestHarness'
import { photoWithCameraData, plainPhoto } from './jpegTestHarness'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { clearPhotoFiles } from './photoFiles'
import { createDeviceSnapCapture } from './snapServices'

// RF-158: a meal photo stays on the phone only until it is in memory. The real capture code (snapServices.ts), with
// stand-ins for the camera, the photo picker and the image library that write files where the real ones do.

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}))
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: { manipulate: jest.fn() } }))

jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const fullPhoto = `${cacheUri}ImagePicker/full.jpg`
const smallPhoto = `${cacheUri}ImageManipulator/small.jpg`
const inPhotoLibrary = 'file:///photo-library/original.jpg'
const filesLeft = () => [...phoneFiles.contents.keys()]
const thumbnailUri = `data:image/jpeg;base64,${plainPhoto}`

const picker = jest.mocked(ImagePicker)
const release = { context: jest.fn(), image: jest.fn() }

const pickedPhoto = (uri = fullPhoto) => {
  phoneFiles.contents.set(uri, photoWithCameraData)
  return { canceled: false, assets: [{ uri, width: 4000, height: 3000 }] } as ImagePicker.ImagePickerResult
}

// Keeps the camera data on purpose: the app must not depend on what the library leaves out.
const stubImageLibrary = (failsAt?: 'resizing' | 'saving') => {
  jest.mocked(ImageManipulator.manipulate).mockImplementation((source) => {
    const context = {
      resize: () => context,
      renderAsync: async () => {
        if (failsAt === 'resizing') throw new Error('Not enough memory')
        return {
          saveAsync: async () => {
            phoneFiles.contents.set(smallPhoto, 'half a file')
            if (failsAt === 'saving') throw new Error('The disk is full')
            const base64 = phoneFiles.contents.get(String(source))
            return { uri: smallPhoto, base64 }
          },
          release: release.image,
        }
      },
      release: release.context,
    }
    return context as never
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  phoneFiles.contents.clear()
  phoneFiles.failingDeletes.clear()
  phoneFiles.contents.set(inPhotoLibrary, 'original')
  phoneFiles.contents.set(`${cacheUri}other/keep.txt`, 'not a photo')
  picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never)
  picker.launchCameraAsync.mockImplementation(async () => pickedPhoto())
  picker.launchImageLibraryAsync.mockImplementation(async () => pickedPhoto())
  stubImageLibrary()
})

const alwaysThere = [inPhotoLibrary, `${cacheUri}other/keep.txt`]

const renderSnap = async (scenario: 'auto' | 'connectionLost' | 'hang' = 'auto') => {
  const fake = createFakeAiExtractClient({ delayMs: 0, scenario, now: () => new Date(2026, 10, 30, 15, 0) })
  const sent: { photo: unknown; filesThen: string[] }[] = []
  const client: AiExtractClient = {
    ...fake,
    extract: (request, signal) => {
      sent.push({ photo: request, filesThen: filesLeft() })
      return fake.extract(request, signal)
    },
  }
  const { Providers } = setUpCheckIn({})
  const mealStore = { loadDays: async () => [], addLog: jest.fn(), onExternalChange: () => () => undefined }
  await render(
    <Providers>
      <MealLogProvider openStore={async () => mealStore}>
        <SnapScreen
          services={{ isAvailable: true, client, capture: createDeviceSnapCapture(), consent: createMemoryAiConsentGate(), timeZone: 'Asia/Baku', newId: () => 'id' }}
          needHelpServices={fakeNeedHelpServices()}
          startWith="choose"
          onClose={jest.fn()}
          onChooseFoods={jest.fn()}
          onSeePlus={jest.fn()}
          onSaved={jest.fn()}
        />
      </MealLogProvider>
    </Providers>,
  )
  await screen.findByTestId('snap.screen.takePhoto')
  return { fake, sent }
}

// The gallery is offered when the camera is off.
const ways = {
  'the camera': () => fireEvent.press(screen.getByTestId('snap.screen.takePhoto')),
  'the gallery': async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as never)
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    await fireEvent.press(await screen.findByTestId('snap.cameraOff.gallery'))
  },
}

describe('reading a meal photo', () => {
  it.each(Object.entries(ways))('from %s: both files are gone before the photo is sent, and it is shown from memory', async (_way, takePhoto) => {
    const { sent } = await renderSnap()
    await takePhoto()
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(sent).toHaveLength(1)
    expect(sent[0]?.filesThen).toEqual(alwaysThere)
    expect(JSON.stringify(sent[0]?.photo)).toContain(plainPhoto)
    expect(screen.getByTestId('snap.confirm.thumbnail', { includeHiddenElements: true }).props.source).toEqual({ uri: thumbnailUri })
    expect(screen.getByText('Photo deleted after reading.', { exact: false })).toBeTruthy()
  })

  it('the photo shows while it is read', async () => {
    await renderSnap('hang')
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    await screen.findByTestId('snap.reading.line')
    expect(screen.getByLabelText(en.snap.photoA11yLabel).props.source).toEqual({ uri: thumbnailUri })
  })

  it('"Try again" after a lost connection sends the same photo, with no file left', async () => {
    const { fake, sent } = await renderSnap('connectionLost')
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    await screen.findByTestId('snap.failed.state.dropped')
    expect(filesLeft()).toEqual(alwaysThere)
    fake.setScenario('auto')
    await fireEvent.press(screen.getByTestId('snap.failed.tryAgain'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(sent).toHaveLength(2)
    expect(JSON.stringify(sent[1]?.photo)).toContain(plainPhoto)
    expect(sent[1]?.filesThen).toEqual(alwaysThere)
    expect(picker.launchCameraAsync).toHaveBeenCalledTimes(1)
  })

  it.each([fullPhoto, smallPhoto])('%s can’t be deleted: the log still works, the other file goes, and nothing says the photo is deleted', async (stuck) => {
    phoneFiles.failingDeletes.set(stuck, Infinity)
    const { sent } = await renderSnap()
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(sent[0]?.filesThen).toEqual([...alwaysThere, stuck])
    expect(screen.queryByText('Photo deleted after reading.', { exact: false })).toBeNull()
  })
})

describe('the capture', () => {
  const capture = createDeviceSnapCapture()

  it('sends no place, time or camera data', async () => {
    const result = await capture.choosePhoto()
    expect(result).toEqual({ status: 'ok', photo: { uri: thumbnailUri, base64: plainPhoto, mimeType: 'image/jpeg', isFileLeft: false } })
    expect(atob(plainPhoto)).not.toMatch(/GPS|2026|PhoneMaker|Baku|home/)
  })

  it.each(['resizing', 'saving'] as const)('%s fails: no photo, no file left, and the picture leaves memory', async (step) => {
    stubImageLibrary(step)
    expect(await capture.takePhoto()).toEqual({ status: 'failed' })
    expect(filesLeft()).toEqual(alwaysThere)
    expect(release.context).toHaveBeenCalledTimes(1)
    expect(release.image).toHaveBeenCalledTimes(step === 'saving' ? 1 : 0)
  })

  it('a camera that fails after it wrote its file leaves none', async () => {
    picker.launchCameraAsync.mockImplementation(async () => {
      pickedPhoto()
      throw new Error('The camera stopped')
    })
    expect(await capture.takePhoto()).toEqual({ status: 'failed' })
    expect(filesLeft()).toEqual(alwaysThere)
  })

  it('a photo that isn’t a whole JPEG is not sent', async () => {
    picker.launchCameraAsync.mockImplementation(async () => {
      const result = pickedPhoto()
      phoneFiles.contents.set(fullPhoto, btoa('GPS'))
      return result
    })
    expect(await capture.takePhoto()).toEqual({ status: 'failed' })
    expect(filesLeft()).toEqual(alwaysThere)
  })

  it('cancel and no permission stay as they were', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null })
    expect(await capture.choosePhoto()).toEqual({ status: 'cancelled' })
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as never)
    expect(await capture.takePhoto()).toEqual({ status: 'denied' })
    expect(picker.launchCameraAsync).not.toHaveBeenCalled()
  })

  it('a photo outside the app’s cache is read and never deleted', async () => {
    picker.launchImageLibraryAsync.mockImplementation(async () => pickedPhoto(inPhotoLibrary))
    expect(await capture.choosePhoto()).toMatchObject({ status: 'ok', photo: { isFileLeft: false } })
    expect(filesLeft()).toEqual(alwaysThere)
  })
})

// RF-182: a health delete from another phone clears both folders, also while a photo is taken.
describe('the folders are cleared while a photo is taken', () => {
  const cleared = <Result,>(result: Result): Result => {
    clearPhotoFiles()
    return result
  }
  const clearAt = {
    'before the camera has written it': () => picker.launchCameraAsync.mockImplementation(async () => pickedPhoto(cleared(fullPhoto))),
    'before the app has read it': () => {
      picker.launchCameraAsync.mockImplementation(async () => cleared(pickedPhoto()))
      // As both libraries do: a file that isn't there can't be read.
      jest.mocked(ImageManipulator.manipulate).mockImplementation((source) => {
        const context = {
          resize: () => context,
          renderAsync: async () => {
            if (!phoneFiles.contents.has(String(source))) throw new Error('The file doesn’t exist')
          },
          release: release.context,
        }
        return context as never
      })
    },
  }

  it('before the camera has written it: the photo is read as usual', async () => {
    clearAt['before the camera has written it']()
    await renderSnap()
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(filesLeft()).toEqual(alwaysThere)
  })

  it('before the app has read it: only that photo is lost, nothing is sent, and the next one works', async () => {
    clearAt['before the app has read it']()
    const { sent } = await renderSnap()
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    await waitFor(() => expect(release.context).toHaveBeenCalledTimes(1))
    expect(sent).toEqual([])
    expect(screen.queryByTestId('snap.confirm')).toBeNull()
    expect(filesLeft()).toEqual(alwaysThere)
    stubImageLibrary()
    picker.launchCameraAsync.mockImplementation(async () => pickedPhoto())
    await fireEvent.press(await screen.findByTestId('snap.failed.tryAgain'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(sent).toHaveLength(1)
  })

  it('once it is read: it is in memory, so the reading and the page to confirm go on', async () => {
    const { sent } = await renderSnap('hang')
    await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
    await screen.findByTestId('snap.reading.line')
    clearPhotoFiles()
    expect(sent).toHaveLength(1)
    expect(screen.getByLabelText(en.snap.photoA11yLabel).props.source).toEqual({ uri: thumbnailUri })
  })
})

describe('clearPhotoFiles', () => {
  it.each([
    inPhotoLibrary,
    'content://media/external/images/1',
    'file:///cache-of-another-app/photo.jpg',
    `${cacheUri}../photo-library/photo.jpg`,
    `${cacheUri}%2e%2e/photo-library/photo.jpg`,
    `${cacheUri}other/..%2F..%2Fphoto-library/photo.jpg`,
    cacheUri,
  ])('never deletes %s', (uri) => {
    phoneFiles.contents.set(uri, 'someone’s photo')
    expect(clearPhotoFiles([uri])).toBe(true)
    expect(filesLeft()).toContain(uri)
  })

  it('deletes a named photo in the cache but in neither folder', () => {
    const uri = `${cacheUri}elsewhere/meal%20photo.jpg`
    phoneFiles.contents.set(uri, 'x')
    expect(clearPhotoFiles([uri])).toBe(true)
    expect(filesLeft()).toEqual(alwaysThere)
  })

  it('tries once more straight away', () => {
    phoneFiles.contents.set(fullPhoto, 'x')
    phoneFiles.failingDeletes.set(fullPhoto, 1)
    expect(clearPhotoFiles()).toBe(true)
    expect(filesLeft()).toEqual(alwaysThere)
  })

  it('a file that stays: says so, and the rest go', () => {
    const others = [`${cacheUri}ImagePicker/b.jpg`, smallPhoto]
    ;[fullPhoto, ...others].forEach((uri) => phoneFiles.contents.set(uri, 'x'))
    phoneFiles.failingDeletes.set(fullPhoto, Infinity)
    expect(clearPhotoFiles()).toBe(false)
    expect(filesLeft()).toEqual([...alwaysThere, fullPhoto])
  })

  it('an address that can’t be read is not called deleted, and doesn’t keep the others', () => {
    phoneFiles.contents.set(fullPhoto, 'x')
    expect(clearPhotoFiles([`${cacheUri}%E0%A4%A`])).toBe(false)
    expect(filesLeft()).toEqual(alwaysThere)
  })
})

describe('the next app start', () => {
  // A new run of the app: its own memory, the same files.
  const nextStart = (use: (photos: typeof PhotoFiles) => void) => jest.isolateModules(() => use(jest.requireActual<typeof PhotoFiles>('./photoFiles')))

  it('removes what is in both folders, and nothing else', () => {
    ;[fullPhoto, smallPhoto].forEach((uri) => phoneFiles.contents.set(uri, 'x'))
    nextStart((photos) => {
      photos.clearPhotoFilesOnStart()
      expect(filesLeft()).toEqual(alwaysThere)
    })
  })

  it('removes a file that could not be deleted after the reading', async () => {
    phoneFiles.failingDeletes.set(fullPhoto, Infinity)
    await createDeviceSnapCapture().takePhoto()
    expect(filesLeft()).toContain(fullPhoto)
    phoneFiles.failingDeletes.clear()
    nextStart((photos) => {
      photos.clearPhotoFilesOnStart()
      expect(filesLeft()).toEqual(alwaysThere)
    })
  })

  it('runs once, so it can’t delete a photo that is being read', () => {
    nextStart((photos) => {
      photos.clearPhotoFilesOnStart()
      phoneFiles.contents.set(fullPhoto, 'being read')
      photos.clearPhotoFilesOnStart()
      expect(phoneFiles.contents.has(fullPhoto)).toBe(true)
    })
  })

  it('also runs before a photo is taken, when the start has not done it yet', () => {
    const leftOver = `${cacheUri}ImagePicker/old.jpg`
    phoneFiles.contents.set(leftOver, 'x')
    nextStart(() => {
      const isolatedPicker = jest.requireMock<typeof picker>('expo-image-picker')
      let filesAtLaunch: string[] = []
      isolatedPicker.launchImageLibraryAsync.mockImplementation(async () => {
        filesAtLaunch = filesLeft()
        return { canceled: true, assets: null }
      })
      const services = jest.requireActual<{ createDeviceSnapCapture: typeof createDeviceSnapCapture }>('./snapServices')
      void services.createDeviceSnapCapture().choosePhoto()
      expect(filesAtLaunch).toEqual(alwaysThere)
    })
  })
})
