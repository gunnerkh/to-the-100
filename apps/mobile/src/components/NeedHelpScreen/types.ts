// need-help.md 3 item 1: a back arrow when the screen is opened from a link (the route), the close ✕ when it is the
// automatic sheet or the lock screen's overlay.
export type NeedHelpPresentation = 'pushed' | 'sheet'

// What the automatic sheet sits over (need-help.md 4.3.1): a food or drink log, or a free-text answer such as
// onboarding "Something else". Only the line above the title and the back button change.
export type AutoHelpKind = 'log' | 'answer'
