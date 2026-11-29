import type { EvaluationResult, SliceSummary } from './runner'
import type { GroupMetrics } from './metrics'
import type { FoodGroup } from './taxonomy'

export type ReportContext = {
  goldSetPath: string
  goldSetSha256: string
  promptVersion: string
}

const percent = (value: number | null): string => (value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`)
const decimal = (value: number | null, digits = 3): string => (value === null ? 'n/a' : value.toFixed(digits))
const milliseconds = (value: number | null): string => (value === null ? 'n/a' : `${Math.round(value)} ms`)

const money = (value: number | null, currency: string): string =>
  value === null ? 'no price' : `${currency} ${value.toFixed(5)}`

const interval = (summary: SliceSummary): string => {
  const ci = summary.foodGroupMicroF1
  return ci ? `${ci.lower.toFixed(3)} - ${ci.upper.toFixed(3)}` : 'n/a'
}

const table = (header: string[], rows: string[][]): string =>
  [`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n')

const sliceRows = (summaries: readonly SliceSummary[], currency: string): string[][] =>
  summaries.map((summary) => [
    summary.label,
    String(summary.itemCount),
    decimal(summary.foodGroupMicroF1?.estimate ?? null),
    interval(summary),
    percent(summary.exactSetMatchRate),
    percent(summary.schemaRejectRate),
    percent(summary.adapterErrorRate),
    milliseconds(summary.latencyP50Ms),
    milliseconds(summary.latencyP95Ms),
    money(summary.costPerLog, currency),
  ])

const sliceHeader = [
  'Slice',
  'Items',
  'Micro-F1',
  '95% CI',
  'Exact match',
  'Schema rejects',
  'Call errors',
  'p50 latency',
  'p95 latency',
  'Cost per log',
]

const groupTable = (groups: readonly GroupMetrics<FoodGroup>[]): string =>
  table(
    ['Group', 'Support', 'TP', 'FP', 'FN', 'Precision', 'Recall'],
    groups.map((group) => [
      group.group,
      String(group.support),
      String(group.truePositives),
      String(group.falsePositives),
      String(group.falseNegatives),
      percent(group.precision),
      percent(group.recall),
    ]),
  )

export const renderMarkdownReport = (result: EvaluationResult, context: ReportContext): string => {
  const currency = result.price?.currency ?? 'USD'
  const { config } = result
  const ruleText = config.passRule === 'ciLowerBound' ? 'lower bound of the 95% CI' : 'point estimate'
  const lines: string[] = []

  lines.push(`# AI evaluation report: ${result.adapter.id}`, '')
  if (result.adapter.isOffline) {
    lines.push('> Offline run (mock or fake vendor). These numbers test the harness only and say nothing about any real model.', '')
  }
  lines.push(
    `**Verdict: ${result.passes ? 'PASS' : 'FAIL'}** (food-group micro-F1 per cuisine, ${ruleText}, bar ${config.passBar.toFixed(2)})`,
    '',
    table(
      ['Cuisine', 'Result', 'Detail', 'Enough items?'],
      result.verdicts.map((verdict) => [
        verdict.cuisine,
        verdict.passes ? 'pass' : 'fail',
        verdict.reason,
        verdict.belowMinimumItems ? `no (minimum ${config.minItemsPerCuisine})` : 'yes',
      ]),
    ),
    '',
    '## Run',
    '',
    table(
      ['Field', 'Value'],
      [
        ['Started', result.startedAt],
        ['Adapter', `${result.adapter.id} (model ${result.adapter.model}, region ${result.adapter.region})`],
        ['Prompt version', context.promptVersion],
        ['Gold set', `${result.goldSetName} (${context.goldSetPath})`],
        ['Gold set SHA-256', `\`${context.goldSetSha256}\``],
        ['Bootstrap', `${config.bootstrapIterations} resamples, seed ${config.seed}, ${Math.round(config.confidenceLevel * 100)}% percentile interval`],
        ['Concurrency', String(config.concurrency)],
        [
          'Price',
          result.price
            ? `${currency} ${result.price.inputPerMillionTokens}/M input, ${result.price.outputPerMillionTokens}/M output, ${result.price.perImage}/image`
            : 'not in the price table',
        ],
      ],
    ),
    '',
    '## Summary',
    '',
    table(sliceHeader, sliceRows([result.overall, ...result.byCuisine], currency)),
    '',
    'Rejected outputs and failed calls count as "nothing found", so they lower micro-F1 and exact match.',
    'Exact match compares the full set of food groups (good and limit) for an item.',
    '',
    '## Drinks',
    '',
    table(
      ['Slice', 'Drink-kind micro-F1', 'Standard-drink MAE (alcohol items)'],
      [result.overall, ...result.byCuisine].map((summary) => [
        summary.label,
        decimal(summary.drinkKindMicroF1),
        decimal(summary.standardDrinkMae, 2),
      ]),
    ),
    '',
    'Standard drinks are computed in code from drink kind and volume (10 g alcohol each).',
    '',
  )

  if (result.byTag.length > 0) {
    lines.push('## Tagged slices', '', table(sliceHeader, sliceRows(result.byTag, currency)), '')
  }

  const reasons = Object.entries(result.overall.rejectReasons)
  lines.push('## Schema rejects by reason', '')
  lines.push(reasons.length === 0 ? 'None.' : table(['Reason', 'Count'], reasons.map(([reason, count]) => [reason, String(count)])))
  lines.push('')

  lines.push('## Per-group precision and recall', '', '### All cuisines', '', groupTable(result.overall.perGroup), '')
  for (const summary of result.byCuisine) {
    lines.push(`### ${summary.label}`, '', groupTable(summary.perGroup), '')
  }
  return lines.join('\n')
}
