import { requireOptionalNativeModule } from 'expo'

// The part of expo-clipboard's native module that "Copy number" and "Copy address" use (`expo-clipboard` passes
// its options flattened; we pass none).
type ClipboardModule = { setStringAsync: (text: string, options: Record<string, never>) => Promise<boolean> }

// Loaded on the first copy, never at import: `expo-clipboard` requires its native module when imported, and this file
// is imported by the root layout, so a build without the module (an older dev client or binary, or an update sent to
// one) would crash at launch and take the lock overlay and Need help down with it (Hirao on #389). Missing module:
// the copy rejects and the screen claims nothing.
export const copyToClipboard = async (text: string): Promise<void> => {
  const clipboard = requireOptionalNativeModule<ClipboardModule>('ExpoClipboard')
  if (!clipboard) throw new Error('The clipboard module is not in this build')
  await clipboard.setStringAsync(text, {})
}
