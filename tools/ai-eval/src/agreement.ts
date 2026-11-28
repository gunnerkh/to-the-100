import type { GoldSet } from './goldSet'
import { cohensKappa } from './metrics'
import { foodGroups, type Cuisine, type FoodGroup } from './taxonomy'

/**
 * Inter-labeller agreement for double-labelled items (labelling guide
 * section 6). Kappa is computed per food group as a yes/no judgement, using
 * the first two labeller records of each item.
 */

export type GroupAgreement = {
  group: FoodGroup
  kappa: number | null
  rawAgreement: number | null
}

export type CuisineAgreement = {
  cuisine: Cuisine
  doubleLabelledItems: number
  exactSetAgreement: number | null
  groups: GroupAgreement[]
  /** Unweighted mean of the defined per-group kappas. */
  meanKappa: number | null
}

/** Guide section 6: per-group kappa below this sends the group back for guide changes and relabelling. */
export const minimumKappa = 0.8

const hasGroup = (groups: readonly string[], group: FoodGroup): boolean => groups.includes(group)

export const computeAgreement = (goldSet: GoldSet): CuisineAgreement[] => {
  const cuisinesPresent = [...new Set(goldSet.items.map((item) => item.cuisine))]
  return cuisinesPresent.map((cuisine) => {
    const pairs = goldSet.items
      .filter((item) => item.cuisine === cuisine)
      .flatMap((item) => {
        const [first, second] = item.labels
        return first && second ? [{ first: [...first.goodGroups, ...first.limitGroups], second: [...second.goodGroups, ...second.limitGroups] }] : []
      })
    const groups = foodGroups.map((group) => {
      const raterA = pairs.map((pair) => hasGroup(pair.first, group))
      const raterB = pairs.map((pair) => hasGroup(pair.second, group))
      const agreed = raterA.filter((answer, index) => answer === raterB[index]).length
      return {
        group,
        kappa: cohensKappa(raterA, raterB),
        rawAgreement: pairs.length === 0 ? null : agreed / pairs.length,
      }
    })
    const definedKappas = groups.map((entry) => entry.kappa).filter((kappa): kappa is number => kappa !== null)
    const exactAgreements = pairs.filter(
      (pair) => pair.first.length === pair.second.length && pair.first.every((group) => pair.second.includes(group)),
    ).length
    return {
      cuisine,
      doubleLabelledItems: pairs.length,
      exactSetAgreement: pairs.length === 0 ? null : exactAgreements / pairs.length,
      groups,
      meanKappa: definedKappas.length === 0 ? null : definedKappas.reduce((sum, kappa) => sum + kappa, 0) / definedKappas.length,
    }
  })
}

const format = (value: number | null): string => (value === null ? 'n/a' : value.toFixed(2))

export const renderAgreementReport = (agreements: readonly CuisineAgreement[]): string => {
  const lines = ['# Labeller agreement (Cohen\'s kappa per food group)', '']
  for (const agreement of agreements) {
    lines.push(
      `## ${agreement.cuisine}`,
      '',
      `Double-labelled items: ${agreement.doubleLabelledItems}. Exact set agreement: ${format(agreement.exactSetAgreement)}. Mean kappa: ${format(agreement.meanKappa)}.`,
      '',
      '| Group | Kappa | Raw agreement | Status |',
      '|---|---|---|---|',
      ...agreement.groups.map((group) => {
        const status = group.kappa === null ? 'not enough variation' : group.kappa >= minimumKappa ? 'ok' : 'review guide'
        return `| ${group.group} | ${format(group.kappa)} | ${format(group.rawAgreement)} | ${status} |`
      }),
      '',
    )
  }
  return lines.join('\n')
}
