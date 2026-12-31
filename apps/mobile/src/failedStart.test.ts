/**
 * @jest-environment node
 */
import { StorageError } from '@tothe100/platform-storage'
import { canStartOver, isStartFault, startFaultOf, type StartFault } from './failedStart'

// MOB-006: which screen a database that doesn't open gets. A wrong "damaged" would offer to delete someone's information.

const ios = (text: string) => new Error(`Calling the 'execAsync' function has failed\n→ Caused by: ${text}`)
const opening = (cause: unknown) => new StorageError('openFailed', 'Opening the database failed at step "readSchema"', { cause })
const migrating = (cause: unknown) => new StorageError('migrationFailed', 'Migration 21 "checkins_sleep_times_sync" failed', { cause })

it.each<[string, unknown, StartFault | null]>([
  ['no key', new StorageError('keyMissing', 'x'), 'keyMissing'],
  ['a key in the wrong format', new StorageError('invalidStoredKey', 'x'), 'damaged'],
  ['a file that can not be read', new StorageError('databaseDamaged', 'x'), 'damaged'],
  ['a newer database', new StorageError('databaseNewerThanApp', 'x'), 'needsUpdate'],
  ['a migration that fails by itself', migrating(ios('no such column: mood')), 'needsUpdate'],
  ['a migration without a reason', migrating(undefined), 'needsUpdate'],
  ['a migration and a full phone', migrating(ios('database or disk is full')), 'phoneFull'],
  ['a full phone, by its number', opening(ios('Error code 13: unknown error')), 'phoneFull'],
  ['a full phone, by its words', opening(ios('database or disk is full')), 'phoneFull'],
  ['a full phone, before the migrations', ios('Error code 13: database or disk is full'), 'phoneFull'],
  ...[
    'database disk image is malformed',
    'file is not a database',
    'database is locked',
    'database table is locked: checkins',
    'disk I/O error',
    'out of memory',
    'attempt to write a readonly database',
    'unable to open database file',
    'locking protocol',
    'authorization denied',
  ].map((text): [string, unknown, null] => [`a migration: ${text}`, migrating(ios(text)), null]),
  ['damage that is not from reading the schema', opening(ios('Error code 26: file is not a database')), null],
  ['an I/O error', opening(ios('Error code 10: disk I/O error')), null],
  ['error 130 is not 13', opening(ios('Error code 130: unknown error')), null],
  ['no SQLCipher', new StorageError('encryptionUnavailable', 'x'), null],
  ['no random bytes', new StorageError('randomSourceFailed', 'x'), null],
  ['a locked phone', new Error('User interaction is not allowed'), null],
  ['a Keystore fault', new StorageError('secureStoreUnavailable', 'x'), null],
  ['something else', 'text', null],
])('%s', (_name, error, fault) => {
  expect(startFaultOf(error)).toBe(fault)
})

it('only a missing key and a file that can not be read may be started over', () => {
  const modes = ['keyMissing', 'damaged', 'needsUpdate', 'phoneFull', 'unknown', 'startOver', 'signOut', 'deleteAccount', 'keepSession', null] as const
  expect(modes.filter(canStartOver)).toEqual(['keyMissing', 'damaged'])
  expect(modes.filter(isStartFault)).toEqual(['keyMissing', 'damaged', 'needsUpdate', 'phoneFull'])
})
