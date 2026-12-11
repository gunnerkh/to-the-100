// "Choose foods instead" on Snap or say opens the check-in at the Food card (snap-confirm 2.2 and 15.3, daily-check-in
// 7: "returns to this card"; MF-13). Snap leaves a request here; the check-in takes it when it comes into view, both
// when it opens fresh (from Home) and when Snap closes over it (from the Food card).
let isRequested = false

export const requestCheckInFoodCard = (): void => {
  isRequested = true
}

/** True once per request: the check-in reads it each time it comes into view. */
export const takeCheckInFoodCardRequest = (): boolean => {
  const wasRequested = isRequested
  isRequested = false
  return wasRequested
}
