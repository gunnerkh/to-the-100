import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expandIdSelector } from './testIds'

export const appId = 'com.tothe100.app'

/**
 * Tags a top-level flow may carry. `pending` flows are written ahead of the screens and skipped by default.
 * `largeText` flows run at 200% text: the runner sets the size before the flow and restores it after.
 */
export const knownTags = ['smoke', 'language', 'onboarding', 'checkIn', 'largeText', 'pending'] as const

export type FlowFile = {
  /** File name, for example `language-az.yaml`. */
  name: string
  path: string
  text: string
  tags: string[]
  /** Values from the flow's own `env:` block (header part only). */
  env: Record<string, string>
}

const splitHeader = (text: string): string => text.split(/^---\s*$/m)[0] ?? ''

const stripQuotes = (value: string): string => value.trim().replace(/^(["'])(.*)\1$/, '$2')

const readTags = (header: string): string[] => {
  const block = /^tags:\s*\n((?:[ \t]+-[^\n]*\n?)+)/m.exec(header)?.[1] ?? ''
  return block
    .split('\n')
    .map((line) => line.replace(/^\s*-\s*/, '').trim())
    .filter((tag) => tag.length > 0)
}

const readEnv = (header: string): Record<string, string> => {
  const block = /^env:\s*\n((?:[ \t]+[^\n]*\n?)+)/m.exec(header)?.[1] ?? ''
  const entries = block
    .split('\n')
    .map((line) => /^\s+([A-Z_][A-Z0-9_]*):\s*(.*)$/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => [match[1] ?? '', stripQuotes(match[2] ?? '')] as const)
  return Object.fromEntries(entries)
}

const readFlow = (directory: string, name: string): FlowFile => {
  const path = join(directory, name)
  const text = readFileSync(path, 'utf8')
  const header = splitHeader(text)
  return { name, path, text, tags: readTags(header), env: readEnv(header) }
}

const isYaml = (name: string): boolean => name.endsWith('.yaml')

/** Top-level flows in `directory` (not subflows), sorted by name. */
export const listFlows = (directory: string): FlowFile[] =>
  readdirSync(directory)
    .filter(isYaml)
    .sort()
    .map((name) => readFlow(directory, name))

/** Subflows in `directory/subflows`, sorted by name. */
export const listSubflows = (directory: string): FlowFile[] => listFlows(join(directory, 'subflows'))

/** Every literal test ID a flow selects by `id:` (also inside `childOf`), with regex alternation expanded. */
export const extractTestIds = (text: string): string[] => {
  const matches = text.matchAll(/(?<![A-Za-z])id:[ \t]*("([^"\n]*)"|'([^'\n]*)'|([^\s,}#]+))/g)
  return [...matches].flatMap((match) => expandIdSelector(match[2] ?? match[3] ?? match[4] ?? ''))
}

/** Files named in `runFlow: file:` or `- runFlow: some.yaml`, relative to the flow. */
export const extractSubflowFiles = (text: string): string[] => {
  const nested = [...text.matchAll(/^\s+file:\s*(\S+\.yaml)\s*$/gm)].map((match) => match[1] ?? '')
  const inline = [...text.matchAll(/runFlow:\s*(\S+\.yaml)\s*$/gm)].map((match) => match[1] ?? '')
  return [...nested, ...inline]
}

/** The flow should run with Maestro by default (not tagged `pending`). */
export const isRunnableByDefault = (flow: FlowFile): boolean => !flow.tags.includes('pending')
