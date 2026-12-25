// The phone's files in tests: `expo-file-system` in memory (jest.setup.js), only what the app uses.

export const cacheUri = 'file:///cache/'
export const documentUri = 'file:///documents/'

type PhoneFiles = {
  contents: Map<string, string>
  // How many more times deleting this address fails; `Infinity`: every time.
  failingDeletes: Map<string, number>
}

// One set of files for the whole test file: they stay when a test loads the app's modules again, as on a phone.
const store = globalThis as { fakePhoneFiles?: PhoneFiles }
store.fakePhoneFiles ??= { contents: new Map(), failingDeletes: new Map() }

export const phoneFiles = store.fakePhoneFiles

type Parent = { uri: string } | string

const join = (parent: Parent, name?: string) => {
  const uri = typeof parent === 'string' ? parent : parent.uri
  return name === undefined ? uri : `${uri.replace(/\/$/, '')}/${name}`
}

class FakeFile {
  readonly uri: string
  constructor(parent: Parent, name?: string) {
    this.uri = join(parent, name)
  }
  get exists() {
    return phoneFiles.contents.has(this.uri)
  }
  create() {
    phoneFiles.contents.set(this.uri, '')
  }
  write(contents: string) {
    phoneFiles.contents.set(this.uri, contents)
  }
  delete() {
    const failures = phoneFiles.failingDeletes.get(this.uri) ?? 0
    if (failures > 0) {
      phoneFiles.failingDeletes.set(this.uri, failures - 1)
      throw new Error('The file can’t be deleted')
    }
    // As on a phone: deleting a file that isn't there is an error.
    if (!phoneFiles.contents.delete(this.uri)) throw new Error('The file doesn’t exist')
  }
}

class FakeDirectory {
  readonly uri: string
  constructor(parent: Parent, name?: string) {
    this.uri = join(parent, name)
  }
  private get files() {
    return [...phoneFiles.contents.keys()].filter((uri) => uri.startsWith(`${this.uri}/`)).map((uri) => new FakeFile(uri))
  }
  get exists() {
    return this.files.length > 0
  }
  create() {}
  list() {
    return this.files
  }
  delete() {
    this.files.forEach((file) => file.delete())
  }
}

export const fakeFileSystem = { File: FakeFile, Directory: FakeDirectory, Paths: { cache: { uri: cacheUri }, document: { uri: documentUri } } }
