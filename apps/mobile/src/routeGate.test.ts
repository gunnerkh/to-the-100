import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { alwaysOpenRoutes, canOpenLink, mismatchRoutes, personalRoutes } from './routeGate'

const appFolder = join(__dirname, 'app')

// The routes the root layout sees: a folder with its own layout is one route. `_layout` and `+…` files are no routes.
const routesIn = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return existsSync(join(path, '_layout.tsx')) ? [relative(appFolder, path)] : routesIn(path)
    return name.startsWith('_') || name.startsWith('+') ? [] : [relative(appFolder, path).replace(/\.tsx?$/, '')]
  })

describe('every route is either closed for another account or allowed (RF-126)', () => {
  // A new screen fails here. Put it in `personalRoutes` (routeGate.ts), unless it shows and changes nothing of the
  // person whose information is on the phone.
  it('the lists hold exactly the files in src/app, each once', () => {
    const listed = [...personalRoutes, ...mismatchRoutes, ...alwaysOpenRoutes].map(({ name }) => name)
    expect([...listed].sort()).toEqual(routesIn(appFolder).sort())
  })

  it('only the mismatch screen, sign-in and Need help are allowed', () => {
    expect([...mismatchRoutes, ...alwaysOpenRoutes].map(({ name }) => name)).toEqual(['account-mismatch', 'need-help', 'sign-in'])
  })
})

it('the mismatch screen takes the place of the cover without a slide', () => {
  expect(mismatchRoutes[0]?.options).toMatchObject({ animation: 'none' })
})

describe('how Need help opens', () => {
  const optionsFor = (params?: object) => {
    const options = alwaysOpenRoutes.find(({ name }) => name === 'need-help')?.options
    return typeof options === 'function' ? options({ route: { params } }) : options
  }

  it('slides in, but not from under the account cover', () => {
    expect(optionsFor()).toEqual({ presentation: 'fullScreenModal' })
    expect(optionsFor({ from: 'cover' })).toEqual({ presentation: 'fullScreenModal', animation: 'none' })
  })
})

describe('a link that arrives while the app runs', () => {
  it.each(['tothe100:///need-help', 'tothe100://need-help', '/need-help/', 'tothe100:///need-help?from=x#y'])('%s always opens', (link) => {
    expect(canOpenLink(link, false)).toBe(true)
  })

  it.each(['tothe100:///', 'tothe100:///check-in', 'tothe100:///check-in?next=/need-help', '/need-help/more', '/sign-in', '/account-mismatch'])(
    '%s opens only while the information may be shown',
    (link) => {
      expect(canOpenLink(link, false)).toBe(false)
      expect(canOpenLink(link, true)).toBe(true)
    },
  )
})
