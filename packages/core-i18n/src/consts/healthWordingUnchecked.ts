// Keys whose Azerbaijani or Japanese text carries health wording Dr. Fatima has not checked yet: marked with an
// `HW-UNCHECKED` comment on the line(s) above the key in az.ts or ja.ts. checks/hwUnchecked.test.ts fails when the
// comments and this list disagree, either way. apps/mobile/release/healthWordingGate.ts refuses a preview or production
// build while either list is not empty (Dr. Fatima's condition on #331, 14 Dec 2026: preview builds reach testers).
// Local and development builds may show the draft.
//
// When her check clears a key: remove the comment and the entry in the same change.

export const healthWordingUncheckedKeys: Record<'az' | 'ja', readonly string[]> = {
  // F7 batch 13 rows 23-30: waiting for the physician (Dr. Fatima, 14 Dec 2026).
  az: [
    'healthNumbers.check.confirmTitle',
    'healthNumbers.check.confirmBody',
    'healthNumbers.check.confirmYes',
    'healthNumbers.check.confirmChange',
    'healthNumbers.safety.urgent',
    'healthNumbers.safety.callButton',
    'healthNumbers.safety.remeasure',
    'healthNumbers.safety.doctor',
  ],
  ja: [
    'healthNumbers.check.confirmTitle',
    'healthNumbers.check.confirmBody',
    'healthNumbers.check.confirmYes',
    'healthNumbers.check.confirmChange',
    'healthNumbers.safety.urgent',
    'healthNumbers.safety.callButton',
    'healthNumbers.safety.remeasure',
    'healthNumbers.safety.doctor',
  ],
}
