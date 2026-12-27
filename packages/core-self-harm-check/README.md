# @tothe100/core-self-harm-check

The on-phone check for explicit self-harm language (need-help 4.1-4.4), built to architecture 7.5. Pure TypeScript:
no dependencies, no I/O, nothing logged, stored or sent. `hasSelfHarmLanguage(text)` answers only `true` or `false`.

| File | What it holds |
|---|---|
| `src/latinPath.ts` | English, Azerbaijani, Japanese romaji and Russian rows: NFKC, `toLowerCase`, U+0307 out, fold table (AZ letters, `ё` to `е`), Cyrillic U+0400-U+04FF kept as letters, whole tokens, `*` prefix tokens, masks of every Latin list longest first |
| `src/japanesePath.ts` | Japanese rows: stretch marks out, allow-list breaks, copies A and B, masks, substring inside one stretch |
| `src/listStatus.ts` | One status per list, which lists still need a native reviewer, and `selfHarmListsReleaseProblem` |
| `src/reviewRows.ts` | `selfHarmRowsForReview`, for the development-time collision tool only |
| `src/consts/` | The lists, with the IDs from their source files |
| `src/testData/` | The test sets from the source files. Test data only: not exported, never shipped |

| Language | Source | Status |
|---|---|---|
| English | `docs/compliance/self-harm-phrases-draft-2026-12-04.md` | Draft (advisor) |
| Azerbaijani | `docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md`, section 2; masks AX05-AX15 from `self-harm-az-collision-report.md` | Draft (native reviewer, advisor). All rows live since RF-24: a short `*` ending is allowed after whole words (7.5 §10 (1)). Masks AX05-AX15 are provisional (`provisionalMasksAz`) until the AZ reviewer confirms them |
| Japanese | Same file, section 3 | Draft (native reviewer, advisor). A row starting with a-z needs a non-a-z character before it (7.5 §10 (2), RF-24), so `methodしたい` doesn't match |
| Russian | `docs/compliance/self-harm-phrases-ru-draft-2026-12-05.md` | Draft (native reviewer, advisor) |

The release check fails while any list is a draft or waits for its native reviewer. Only the advisor's written
sign-off, with role and date in the compliance file (never the name), changes a status, in its own PR.
