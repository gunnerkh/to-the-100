// Builds the test driver (driver.c) with the SQLCipher source that expo-sqlite ships, and expo-sqlite's own build flags.
// Nothing is downloaded or installed. Built once (about 8 s) and kept in node_modules/.cache until expo-sqlite or the
// driver changes.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'

const packageRoot = path.resolve(import.meta.dirname, '../..')
const expoSqlite = realpathSync(path.join(packageRoot, 'node_modules/expo-sqlite'))
const sqlCipherSource = path.join(expoSqlite, 'vendor/sqlcipher')
const driverSource = path.join(import.meta.dirname, 'driver.c')

type Platform = { buildFile: string; flagLines: RegExp; libraries: readonly string[]; compilerHelp: string }

/** A Mac builds what iPhones get (Apple's CommonCrypto), Linux what Android gets (OpenSSL). */
const platforms: Partial<Record<NodeJS.Platform, Platform>> = {
  darwin: {
    buildFile: 'ios/ExpoSQLite.podspec',
    flagLines: /^\s*sqlite_cflags\b.*'(.*)'/gm,
    libraries: ['-framework', 'Security', '-framework', 'CoreFoundation'],
    compilerHelp: 'install the Xcode command line tools (xcode-select --install)',
  },
  linux: {
    buildFile: 'android/build.gradle',
    flagLines: /^\s*(?:def )?buildFlags\b.*'(.*)'/gm,
    libraries: ['-lcrypto', '-lm', '-ldl', '-lpthread'],
    compilerHelp: 'install a C compiler and the OpenSSL headers (apt install build-essential libssl-dev)',
  },
}

/** The compiler flags in expo-sqlite's own build file, so a change there reaches these tests by itself. */
export const readShippedFlags = (buildFile: string, flagLines: RegExp): string[] => {
  const flags = [...buildFile.matchAll(flagLines)].flatMap((line) => line[1]?.match(/-D\S+/g) ?? [])
  const needed = ['-DSQLITE_HAS_CODEC=1', '-DSQLITE_EXTRA_INIT=sqlcipher_extra_init', '-DSQLITE_TEMP_STORE=2']
  const missing = needed.filter((flag) => !flags.includes(flag))
  if (missing.length > 0) throw new Error(`expo-sqlite's build file changed: ${missing.join(', ')} not found`)
  return flags
}

export const buildSqlCipherDriver = (): string => {
  const platform = platforms[process.platform]
  if (!platform) throw new Error(`The encrypted database tests run on macOS and Linux, not on ${process.platform}`)
  const flags = readShippedFlags(readFileSync(path.join(expoSqlite, platform.buildFile), 'utf8'), platform.flagLines)
  const hash = createHash('sha256')
  for (const file of [path.join(sqlCipherSource, 'sqlite3.c'), path.join(sqlCipherSource, 'sqlite3.h'), driverSource, import.meta.filename]) hash.update(readFileSync(file))
  hash.update(flags.join(' '))

  const cache = path.join(packageRoot, 'node_modules/.cache/sqlcipher-driver')
  const program = path.join(cache, `${process.platform}-${process.arch}-${hash.digest('hex').slice(0, 16)}`)
  if (existsSync(program)) return program

  // Older builds stay: another run may be building or using one right now.
  mkdirSync(cache, { recursive: true })
  const unfinished = `${program}.${process.pid}`
  const compile = (...args: string[]) => execFileSync('cc', args, { stdio: ['ignore', 'ignore', 'pipe'] })
  try {
    // -Dfsync: the driver has to see each sync (driver.c). -Os as in a release build of the app.
    compile('-Os', '-w', ...flags, '-Dfsync=driverFsync', '-c', path.join(sqlCipherSource, 'sqlite3.c'), '-o', `${unfinished}.o`)
    compile('-Os', '-Wall', ...flags, '-I', sqlCipherSource, driverSource, `${unfinished}.o`, '-o', unfinished, ...platform.libraries)
  } catch (error) {
    throw new Error(`The encrypted database tests could not build SQLCipher. Without a compiler: ${platform.compilerHelp}`, { cause: error })
  }
  rmSync(`${unfinished}.o`)
  renameSync(unfinished, program)
  return program
}
