// Keys whose Azerbaijani or Japanese text carries health wording Dr. Fatima has not checked yet: marked with an
// `HW-UNCHECKED` comment on the line(s) above the key in az.ts or ja.ts. checks/hwUnchecked.test.ts fails when the
// comments and this list disagree, either way. apps/mobile/release/healthWordingGate.ts refuses a preview or production
// build while either list is not empty (Dr. Fatima's condition on #331, 14 Dec 2026: preview builds reach testers).
// Local and development builds may show the draft.
//
// When her check clears a key: remove the comment and the entry in the same change.

export const healthWordingUncheckedKeys: Record<'az' | 'ja', readonly string[]> = {
  az: [],
  ja: [],
}
