// Test helper only: nothing in the app imports this file. Import it first (before undici loads) in a test that makes
// real requests with undici: the integration tests.
//
// RF-25: the jest-expo preset replaces two Node globals that undici's fetch uses, for React Native:
// - The web stream classes (web-streams-polyfill as ReadableStream and the others). undici builds every response body
//   from the global ReadableStream, and with the polyfill a body that arrives after the headers (the local gateway
//   sometimes sends them in two writes) is never read to the end: `response.json()` waits for ever. On CI that was
//   the hanging sign-in: verifyOtp had its headers and waited on the body.
// - `performance`, a stub with `now` only. undici reads `performance.markResourceTiming` when it loads and calls it
//   when a body ends, so the stub turns a finished request into a TypeError.
// Node's own classes and `performance` are put back here.
import { performance as nodePerformance } from 'node:perf_hooks'
import * as nodeStreams from 'node:stream/web'

const replaced = globalThis as unknown as Record<string, unknown>
for (const [name, value] of Object.entries(nodeStreams)) replaced[name] = value
replaced.performance = nodePerformance
