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

## Final icon set (v1) (Halimat, 30 Nov 2026)

These are the final SVG sources for D (light) and G (dark). **`apps/mobile` uses them since 25 Dec 2026** (Morning Garden, part 2): `apps/mobile/assets` holds copies of the PNGs, and `release/launchPictures.test.ts` fails when a copy differs.

Every file is a standalone SVG with viewBox `0 0 1024 1024`. They use flat colours only, with no text, gradients or filters. The progress arc is drawn as an SVG arc path, not a dash pattern, so it converts cleanly to PNG and to Android vector drawables.

The shape is the same in every file:
- a ring at radius 307.2 with a stroke of 81.92 (the draft's 30 and 8, ×10.24)
- the arc runs clockwise from 12 o'clock for 68% of the ring, with rounded ends
- a sun at radius 133.12 in the centre

### Files (`final/`)

| File | What it is for | Background |
|---|---|---|
| [ios-light.svg](final/ios-light.svg) | iOS main icon (light) and the `icon` fallback | Sky, full bleed, square corners (iOS adds the corner mask) |
| [ios-dark.svg](final/ios-dark.svg) | iOS 18+ dark icon, based on G | Transparent (iOS draws its own dark backdrop) |
| [ios-tinted.svg](final/ios-tinted.svg) | iOS 18+ tinted icon | Transparent; greyscale foreground that iOS tints |
| [android-foreground.svg](final/android-foreground.svg) | Android adaptive icon, foreground layer | Transparent; artwork inside the safe zone |
| [android-background.svg](final/android-background.svg) | Android adaptive icon, background layer | Sky, full bleed |
| [android-monochrome.svg](final/android-monochrome.svg) | Android 13+ themed icon | Transparent; one colour (#000000), Android recolours it |
| [store-1024.svg](final/store-1024.svg) | App Store 1024 artwork and the Google Play 512 icon | Same as ios-light |

### Colours

| Part | Light (D) | Dark (G) | Tinted (greyscale) |
|---|---|---|---|
| Background | `#DCEBF7` sky (unchanged) | transparent (G's navy `#1B2340` is the reference) | transparent |
| Track (rest of ring) | `#C9DCEE` (was `#BFD7EC`) | `#2E3A5A` | `#4D4D4D` |
| Arc | **`#BD5D14`** (was `#D9782D`) | `#F0A04B` | `#D6D6D6` |
| Sun | `#F2B544` (unchanged) | `#FFD36B` | `#FFFFFF` |

**Why the light arc changed:** the draft orange `#D9782D` on the sky was only **2.6:1**, which is below our 3:1 rule for icons (design README, section 5). `#BD5D14` keeps the same hue (about 26°) but is darker, a deeper sunset orange. It is not red. The track was lightened a little so that the arc also stands out from the track by 3:1, and the track still reads as a faint full ring.

In the tinted version, the sun is the brightest part and the arc is the next brightest, the same order as in G. The track is a dark grey, so it stays faint after tinting.

### Contrast checked (WCAG relative luminance)

| Pair | Ratio | Target |
|---|---|---|
| Light: arc `#BD5D14` on sky `#DCEBF7` | **3.6:1** | 3:1, passes |
| Light: arc on track `#C9DCEE` | **3.2:1** | 3:1, passes |
| Light: draft arc `#D9782D` on sky (before) | 2.6:1 | fails, so it was replaced |
| Light: track on sky | 1.2:1 | decorative, kept faint on purpose |
| Light: sun `#F2B544` on sky | 1.5:1 | see note below |
| Dark: arc `#F0A04B` on black backdrop | 9.8:1 | passes |
| Dark: arc on navy `#1B2340` | 7.2:1 | passes |
| Dark: arc on track `#2E3A5A` | 5.3:1 | passes |
| Dark: sun `#FFD36B` on black | 14.8:1 | passes |
| Tinted: arc `#D6D6D6` on track `#4D4D4D` | 5.8:1 | passes (before tinting) |

**Note on the light sun:** the yellow sun on the pale sky is low in contrast (1.5:1). It still reads well because it is large, a solid shape, and a different hue, and the arc carries the 3:1 edge. If the 5-second test shows that people miss the sun, the next step is a deeper gold (`#EFA92E`, 1.7:1) or a slightly deeper sky. Neither should be changed without testing.

**Light wallpapers:** the sky background is close to white (about 1.2:1 against a white wallpaper), so the icon's outline is soft on light wallpapers. The dark arc is what makes the icon visible there, and it now passes 3:1.

### Safe-zone rule (Android)

- The adaptive icon canvas is 108 dp. Launchers show about 72 dp of it, and crop it to a circle, squircle or other shape. Only the central **66 dp circle** is guaranteed to be visible: in a 1024 px source, that is a circle of radius **313 px** around (512, 512).
- That is stricter than a "66% of the canvas" circle (radius 338 px). We use the stricter rule.
- The foreground and monochrome layers use the iOS geometry **scaled to 2/3** around the centre: ring radius 204.8, stroke 54.61, sun radius 88.75.
  - The outer edge of the ring is at **232 px**, well inside 313.
  - The ring fills about the same share of the visible icon (about 68%) as it does on iOS, so both platforms look the same.
- Nothing in the foreground or monochrome layer goes past radius 313. The background layer is full bleed.
- The monochrome layer leaves out the track. In one colour, the track would close the ring and hide the 68%.

### PNG sizes to export

Expo and the stores need PNGs, so these SVGs are the sources. Export with no transparency on the store icon.

| Use | Size | From |
|---|---|---|
| iOS light, dark, tinted | 1024 × 1024 each | ios-light, ios-dark, ios-tinted |
| Android adaptive layers | 432 × 432 per layer (108 dp at xxxhdpi), or 1024 × 1024 sources and let Expo resize (108 dp canvas) | android-foreground, android-background, android-monochrome |
| App Store | 1024 × 1024, opaque | store-1024 |
| Google Play store icon | 512 × 512, opaque | store-1024 |

### How Expo uses them (when the name is confirmed)

In `apps/mobile/app.json` (or `app.config`), using exported PNGs:

```json
{
  "expo": {
    "icon": "./assets/icon/ios-light.png",
    "ios": {
      "icon": {
        "light": "./assets/icon/ios-light.png",
        "dark": "./assets/icon/ios-dark.png",
        "tinted": "./assets/icon/ios-tinted.png"
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/icon/android-foreground.png",
        "backgroundImage": "./assets/icon/android-background.png",
        "monochromeImage": "./assets/icon/android-monochrome.png"
      }
    }
  }
}
```

- `icon` is the fallback for every platform.
- `ios.icon` as an object of `light`, `dark` and `tinted` is supported in recent Expo SDKs. On older iOS versions, only `light` is used.
- `android.adaptiveIcon.backgroundColor: "#DCEBF7"` can replace `backgroundImage`, because the background is one flat colour.
- After wiring, Malik checks the icons on device: light and dark home screens, tinted mode, and circle and squircle launchers.
- Once the icon is final, align the app's accent colour in `apps/mobile/src/consts/theme.ts` with it (open item above). The current accent is blue `#1F5FAD`; the icon's orange `#BD5D14` would only be for decorative use, not for text on white, unless it is checked for 4.5:1.

### PNG exports (30 Nov 2026)

`final/png/` holds the PNGs, rendered from the SVG sources with headless Chrome:

- **iOS (1024):** `ios-light-1024.png` (opaque), plus `ios-dark-1024.png` and `ios-tinted-1024.png` (transparent).
- **Android layers (1024 and 432):** `android-foreground`, `android-background` and `android-monochrome`.
- **Stores:** `store-1024.png` for the App Store and `store-512.png` for Google Play.

- **Launch screen (1024, transparent):** `launch-ios-light` (ios-light without its background) and `launch-android-dark` (the shape of android-foreground in the dark colours), drawn from their SVGs on 25 Dec 2026. The iPhone's dark one is `ios-dark` and Android's light one is `android-foreground`.

Re-export from the SVGs after any colour change, then copy the PNGs to `apps/mobile/assets`.

## The はれ logo (26 Dec 2026, Halimat)

**Founder's choice:** the sun and はれ, in every language, with no "Hale" beside it. Drawing: [hare-logo-final.html](hare-logo-final.html). The three variants before it: [hare-logo.html](hare-logo.html).

**The name doesn't change.** Sentences and notifications keep "Hale", and ハレ in Japanese, until the native reviewers have answered ([Hale rename](../../../localisation/hale-rename.md)). Their answer, on はれ too, comes before outsiders see the Japanese app: 腫れ ("swelling") sounds the same.

### Shape and size

The logo is one drawing, 148 x 52, always scaled as a whole.

| Part | In the 148 x 52 drawing |
|---|---|
| Sun | Circle, radius 13, centre (26, 26) |
| Rays | Eight, 4.2 long, 3.6 wide, round ends, starting 19.2 from the centre |
| は and れ | Font size 44, about 41 high, in the middle of the height: `translate(60 42.6) scale(0.044)` on both paths |
| Space, edge to edge | About 13 from the rays to は, about 5 from は to れ. That is the font's own spacing, not tighter: at 28 high the letters must stay apart |

| Where | Height x width | From 150% text |
|---|---|---|
| Welcome, lock screen and covers | 52 x 148 | 78 x 222 |
| Home | 28 x 80 | Hidden |

- **Clear space:** on Welcome and Home, the exact distances win: 12 below the picture and 8 above the title on Welcome; 2 below the greeting and at least 8 after the date on Home. Anywhere else, keep at least a quarter of the logo's height free on every side. Never smaller than 24 high.
- The logo doesn't grow with the text setting, except for the one step in the table.

### Colours

| Part | Light, on `#FFF8EC` | Dark, on `#241A12` | Theme name |
|---|---|---|---|
| Letters | `#3B2A1A`, about 13:1 | `#FBEFDD`, about 15:1 | `text` |
| Rays | `#BD5D14`, about 4:1 | `#F0A04B`, about 8:1 | `scoreArc` |
| Sun | `#F2B544`, about 1.7:1; the rays and letters carry the logo | `#F2B544` | `sun` |

Only on the page background: never on a card, a photo or the garden picture.

### Where it appears

| Place | How |
|---|---|
| Welcome | Under the garden picture, in place of the word "Hale": 12 below the picture, 8 above the title, start-aligned |
| Top of Home | At the end of the **date line**, not beside the greeting. おはようございます and "Yenidən xoş gəlmisiniz" leave no room there, and the logo must not jump when the greeting changes. The header gets 8 pt taller. A long date wraps beside the logo |
| App lock screen, the cover when the app is in the background, "checking your account", and the full-page messages with "Try again" that stand in place of the app (can't open right now, key missing, deleting failed) | Where the name stood alone before, in the same position |

**Not** in sentences, notifications, emails, agreements, the Help screens, the score or anything shared, and not on the launch screen, which keeps the icon's picture. Store pictures wait for the native reviewers.

### Rules

- **Never without the sun, and はれ never stands alone as text.** Nobody types はれ in a text, a title or a translation file: it exists only as this drawing.
- **No ring around the sun and no number in it:** that is the score.
- **Nothing round at the top right of は:** it would read as ぱ ("pa").
- Not turned, outlined, recoloured, animated or pulled apart. One version for all languages.

### From 150% text

Welcome, lock screen and covers use the larger size. **On Home the logo is hidden together with the date**, as the date is today, so that the score and Today stay high on the screen.

### Screen reader

- **Welcome, lock screen and covers:** one image, label `app.name`: "Hale", in Japanese "ハレ". Never "はれ, sun".
- **Home: decoration, skipped.** The person knows which app is open, and the greeting stays the first thing read.
- Never a button.

### Test IDs

`onboarding.welcome.logo`, `home.header.logo`, `lock.logo`; on the covers the cover's own ID with `.logo`, for example `me.accountChecking.logo`.

### The drawing file

- **Letters:** outlines from Zen Maru Gothic **Black (900)**, は (U+306F) and れ (U+308C). Their source is [hare-letters.svg](hare-letters.svg). No other weight, no added thickness, never redrawn by hand.
- **One file for the whole logo:** [final/hare-logo.svg](final/hare-logo.svg), viewBox `0 0 148 52`, with four parts by ID: `sun` (circle), `rays` (one path, a line 3.6 wide), `ha` (one filled path), `re` (one filled path). One file keeps the distances fixed; four parts let the app colour them for light and dark. The file has the light colours. No text, no font, no gradients.
- **Licence:** SIL Open Font License 1.1, "Copyright 2021 The Zen Maru Gothic Project Authors (https://github.com/googlefonts/zen-marugothic)". The full licence text is beside the drawing, [final/OFL-ZenMaruGothic.txt](final/OFL-ZenMaruGothic.txt), and the copyright line is a comment in the SVG. The font itself doesn't go into the app.

### The app icon stays

**Yes, it stays as it is:** at the size of a home screen icon はれ would be too small to read well, and the sun already links the icon to the logo.

### When it is built

- **Checks (Malik):** at 360 x 800 and 390 x 844, 100% and 200%, light and dark, three languages: nothing overlaps on the date line; "Start check-in" is as visible on Home as before; from 150% no logo on Home; the screen reader says "Hale" once on the welcome screen and nothing for the logo on Home; no text file contains はれ as the name.
