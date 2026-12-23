import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import type { AgreementChecksums, AgreementFiles, AgreementRefresh } from './agreementTexts'

const textsRoot = join(__dirname, '..', 'src', 'consents', 'texts')
const checksumsPath = join(__dirname, 'publishedAgreements.json')

export const readAgreementFiles = (): AgreementFiles =>
  Object.fromEntries(
    readdirSync(textsRoot, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
      .map((entry) => {
        const path = join(entry.parentPath, entry.name)
        return [relative(textsRoot, path).split(sep).join('/'), readFileSync(path, 'utf8')]
      }),
  )

export const readAgreementChecksums = (): AgreementChecksums => JSON.parse(readFileSync(checksumsPath, 'utf8'))

export const writeAgreementRefresh = ({ writes, checksums }: AgreementRefresh): void => {
  for (const [path, content] of Object.entries(writes)) {
    mkdirSync(dirname(join(textsRoot, path)), { recursive: true })
    writeFileSync(join(textsRoot, path), content)
  }
  const sorted = Object.fromEntries(Object.entries(checksums).sort(([left], [right]) => left.localeCompare(right)))
  writeFileSync(checksumsPath, `${JSON.stringify(sorted, null, 2)}\n`)
}
