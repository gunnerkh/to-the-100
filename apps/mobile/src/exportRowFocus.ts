// The delete screens' export link closes the delete screen like Cancel and lands on Me → Privacy and data with the
// Export my data row in view and focused (other-screens "Export my data", the link on both delete screens). The link
// leaves a request here; Me takes it when it comes back into view. It never starts the export (Dr. Fatima H6).
let isRequested = false

export const requestExportRowFocus = (): void => {
  isRequested = true
}

/** True once per request: Me reads it each time it comes back into view. */
export const takeExportRowFocusRequest = (): boolean => {
  const wasRequested = isRequested
  isRequested = false
  return wasRequested
}
