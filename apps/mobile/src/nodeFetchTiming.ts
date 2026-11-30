// Test helper only: nothing in the app imports this file. Import it before `undici` in tests that use Node's own
// fetch. Jest's node environment gives a `performance` without `markResourceTiming`, which undici reads when it loads
// and calls after each response body, failing the suite after the tests have passed.
const timing = performance as Performance & { markResourceTiming?: unknown }

if (typeof timing.markResourceTiming !== 'function') timing.markResourceTiming = () => undefined

export {}
