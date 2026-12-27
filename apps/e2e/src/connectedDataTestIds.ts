// Test IDs of Me → Connected data (docs/design/connected-data.md). Each row is `connectedData.item.<item>`, with `.off` on
// Android while it is off in Health Connect.

export const connectedDataTestIds: readonly string[] = [
  'me.connectedData',
  'connectedData.screen',
  'connectedData.back',
  'connectedData.title',
  'connectedData.state.loading',
  'connectedData.state.error',
  'connectedData.tryAgain',
  'connectedData.state.unsupported',
  'connectedData.state.notInstalled',
  'connectedData.openPlayStore',
  'connectedData.state.notConnected',
  'connectedData.connect',
  'connectedData.item.steps',
  'connectedData.item.sleep',
  'connectedData.help',
  'connectedData.openHealthConnect',
  'connectedData.saved',
  'connectedData.helpPage.screen',
  'connectedData.helpPage.back',
  'connectedData.helpPage.title',
  'connectedData.helpPage.steps',
]
