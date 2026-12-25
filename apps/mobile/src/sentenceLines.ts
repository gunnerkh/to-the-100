// Each sentence on its own line ("All done for today." / "See you tomorrow."), in Japanese too: 「。」 has no space after
// it. The words stay as they are.
export const sentenceLines = (text: string): string => (text.match(/[^.。]+[.。]?/g) ?? [text]).map((sentence) => sentence.trim()).filter(Boolean).join('\n')
