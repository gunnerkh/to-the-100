# @tothe100/ai-eval

Evaluation runner for AI meal-photo logging (PRD F4, architecture section 7). It loads a gold set, calls a vendor adapter for every photo, checks each answer against the strict output schema and writes a markdown report.

Labelling rules and the gold-set format are in [docs/ai/labelling-guide.md](../../docs/ai/labelling-guide.md).

## Commands

```sh
pnpm --filter @tothe100/ai-eval test        # unit tests (metrics, schema, gold set, runner)
pnpm --filter @tothe100/ai-eval typecheck
pnpm --filter @tothe100/ai-eval run run     # mock adapter on the synthetic sample, writes reports/
pnpm --filter @tothe100/ai-eval run agreement   # Cohen's kappa between the two labellers
pnpm --filter @tothe100/ai-eval run cli run --gold <file> --adapter mock --pass-bar 0.85 --strict
```

Options for `run`: `--gold` (JSON or CSV), `--adapter`, `--prices`, `--out`, `--images`, `--pass-bar` (default 0.85), `--pass-rule pointEstimate|ciLowerBound`, `--min-items` (default 200), `--bootstrap` (default 2000), `--seed`, `--concurrency` (default 1), `--strict` (exit 1 when the run fails the bar).

Everything works offline. There are no API keys and no network calls.

## What the report contains

- Verdict per cuisine against the pass bar. Default: food-group **micro-F1 >= 0.85 per cuisine** (launch metric, founder decision 29), point estimate. A cuisine missing from the gold set fails.
- Per slice (all, each cuisine, each tag): micro-F1 with a 95% percentile bootstrap interval, exact-set match, schema-reject rate, call-error rate, p50 and p95 latency, cost per log.
- Per food group: support, TP/FP/FN, precision, recall.
- Drinks: drink-kind micro-F1 and the mean absolute error in standard drinks (computed in code, never by the model).
- Schema rejects by reason.

A rejected answer or a failed call counts as "nothing found", so it lowers accuracy instead of disappearing from the numbers.

## Adapters

- `mock`: perturbs the gold label with seeded mistakes and malformed outputs. Its numbers test the harness, nothing else.
- `anthropic-bedrock-eu`, `google-vertex-eu`, `azure-openai-eu`, `mistral-eu`: typed stubs. They refuse to run until the client is written and all four compliance items (EU or Japan processing, zero retention, no training on inputs, signed DPA) are verified.

## Rules

- Photos never go in git (`images/` is ignored). They live in the access-controlled EU evaluation bucket.
- Every prompt, model or schema change re-runs the full gold set and attaches the report to the pull request.
- Prices go in a price table file per run (see `config/prices.example.json`), with the date the prices were checked.
