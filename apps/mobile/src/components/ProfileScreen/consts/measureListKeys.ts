import type { ListedMeasure } from '../../../measureList'

// The texts and test IDs of the two lists. A waist uses the weight's words where they fit both (texts.md, section 1).
export const measureListKeys = {
  weight: {
    title: 'onboarding.profile.weight',
    add: 'profile.weights.add',
    deleteHiddenA11y: 'profile.weights.deleteHiddenA11y',
    deleteTitle: 'profile.weights.deleteTitle',
    deleted: 'profile.weights.deleted',
    screen: 'me.weights',
    back: 'me.weights.back',
    empty: 'me.weights.empty',
    addButton: 'me.weights.add',
    window: 'me.weights.delete',
    detail: 'me.weights.delete.detail',
    error: 'me.weights.delete.error',
    keep: 'me.weights.keep',
    confirm: 'me.weights.confirm',
  },
  waist: {
    title: 'pillar.body.waistToHeight.name',
    add: 'profile.waists.add',
    deleteHiddenA11y: 'profile.waists.deleteHiddenA11y',
    deleteTitle: 'profile.waists.deleteTitle',
    deleted: 'profile.waists.deleted',
    screen: 'me.waists',
    back: 'me.waists.back',
    empty: 'me.waists.empty',
    addButton: 'me.waists.add',
    window: 'me.waists.delete',
    detail: 'me.waists.delete.detail',
    error: 'me.waists.delete.error',
    keep: 'me.waists.keep',
    confirm: 'me.waists.confirm',
  },
} as const satisfies Record<ListedMeasure, Record<string, string>>
