# @tothe100/core-ai-extraction

The AI extraction contract, shared by the `ai-extract` edge function (Deno,
`apps/backend/supabase/functions`) and the evaluation runner (`tools/ai-eval`, Node). Plain
TypeScript with no dependencies, only `fetch` and WebCrypto, and relative imports with `.ts`
extensions so Deno and Node both load it.

| File | What it holds |
|---|---|
| `src/taxonomy.ts` | Food groups (scoring spec 6.2), drink kinds and strengths, activity and people chips, lab markers and units |
| `src/config.ts` | Thresholds ("Not sure" under 0.6, hidden under 0.3; snap-confirm 4.3, provisional) and size limits |
| `src/input.ts` | Strict parser for the phone's request: only a photo, a transcript or lab text; any other key, `audio` included, is refused |
| `src/items.ts` | Item-level output schema for photos and voice (snap-confirm 9) and its validator |
| `src/lab.ts` | Lab output schema: values and units as printed, never converted, no interpretation |
| `src/prompts.ts` | Versioned fixed prompts; builds the one `VendorCall` an adapter may send |
| `src/present.ts` | Applies thresholds, decides result / nothing found / rejected; photo-level union for scoring |
| `src/adapters/` | `VendorAdapter` interface, the fake adapter, Gemini on Vertex AI (EU), and `selectVendor` with the compliance gate |

Rules this package enforces:

- No mood, emotion, advice, calorie or portion field exists; extra keys are rejected, and reject
  details never echo model text.
- Inputs are data: the prompt says so, and text is fenced so it cannot close the instructions.
- The model never converts units or computes alcohol; drink strength is only taken when printed
  or said, and only for chuhai or "other alcohol".
- A real vendor is refused until its compliance items (EU or Japan processing, zero retention,
  no training on inputs, signed DPA) are `verified` in `src/adapters/registry.ts`.
- Keys are read from environment variables only and never appear in errors.

Every change to a prompt, schema, threshold or model re-runs the evaluation set
(`pnpm --filter @tothe100/ai-eval run vendor-check` offline; a real vendor run for the PR).
