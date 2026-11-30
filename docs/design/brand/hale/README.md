# Hale: first app icon samples (30 Nov 2026)

These are first drafts for decision 41, for the founder to react to. They are not final art. Halimat refines the chosen direction, and Dr. Fatima checks it together with the name.

Each icon shows the score ring at 68%. The ring is the app's main visual, and it shows a score, not a lifespan.

| | Sample | Idea | Colours |
|---|---|---|---|
| 1 | ![Ring and h](icon-1-ring-h.svg) | Ring with a lowercase serif "h" | The app's blue, white |
| 2 | ![Ring and leaf](icon-2-ring-leaf.svg) | Ring with a leaf at the open end: looking after yourself, growth | Cream, green |
| 3 | ![Hare sun](icon-3-hare-sun.svg) | A sun inside the ring, for the Japanese reading ハレ (晴れ, a sunny, special day) | Warm cream, orange, yellow |
| 4 | ![Name in ring](icon-4-wordmark.svg) | The word "hale" inside the ring | White, teal |
| 5 | ![Night ring](icon-5-night-dot.svg) | Dark ring with a white dot where the progress ends | Navy, light blue |

## Notes for choosing

- **Small sizes:** at about 60 pt on a home screen, samples 1, 3 and 5 still read clearly. The word in sample 4 gets small, so a wordmark works better on the store page than on the icon.
- **Older eyes:** samples 1 and 3 have the strongest contrast.
- **Colour:** the colours here are placeholders. Once a direction is chosen, the app's accent colour (`apps/mobile/src/consts/theme.ts`) should match it.
- **Next steps:**
  - The founder picks 1 or 2 directions.
  - Halimat makes the final icon set:
    - the iOS icon (1024 px)
    - the Android adaptive icon (foreground and background layers)
    - a monochrome or tinted version
    - the store artwork
  - Malik uses the chosen icons in the 5-second user test.

## Round 2: variations on sample 3, the sun ring (30 Nov 2026)

The founder liked sample 3. These variations keep the sun-and-ring idea:

| | Sample | Idea |
|---|---|---|
| A | ![Sunrise](sun/sun-a-sunrise.svg) | Half a sun rising over a horizon line: a new day, a fresh start |
| B | ![Rays](sun/sun-b-rays.svg) | A smaller sun with 8 short rays: the most obviously a sun, but busier at small sizes |
| C | ![Sun on ring](sun/sun-c-sun-on-ring.svg) | The sun sits at the end of the progress arc, like the sun moving across the day |
| D | ![Sky](sun/sun-d-sky.svg) | Sample 3 on a pale blue sky: the sunny-day feel, cooler |
| E | ![Warm bold](sun/sun-e-warm-bold.svg) | Orange background with a cream ring: the strongest on a busy home screen |
| F | ![Big sun](sun/sun-f-big-sun.svg) | Thicker ring with no track and a bigger sun: the clearest at small sizes |
| G | ![Evening](sun/sun-g-evening.svg) | Navy evening version, a candidate for the iOS dark-mode icon |

## Chosen direction (founder, 30 Nov 2026)

**D (blue sky) is the main icon, and G (evening) is its dark-mode version.** iOS 18 and later supports dark and tinted icons.

Still to do before it is final:

- **Halimat makes the final art:**
  - the iOS 1024 px icon, plus the dark and tinted versions (G is the base for the dark one)
  - the Android adaptive icon (foreground and background layers) and the monochrome themed icon
  - the store artwork
- **Contrast check:** the orange arc on the pale sky needs to stay visible on light wallpapers.
- **Testing:** Malik uses D and G in the 5-second user test.
- **Accent colour:** align the app's accent colour (`apps/mobile/src/consts/theme.ts`) with the icon's orange and sky blue once the icon is final.
- **Depends on the name:** all of this waits until the name checks for decision 41 pass.
