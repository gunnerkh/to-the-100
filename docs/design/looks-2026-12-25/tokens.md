# Morning Garden tokens (Halimat, 25 Dec 2026)

For Sulaman, to apply as one change. The only theme file is `apps/mobile/src/consts/theme.ts`; I found none in `packages/`.

## Colours: change

| Token | Light | Dark |
|---|---|---|
| `background` | `#FFF8EC` | `#241A12` |
| `text` | `#3B2A1A` | `#FBEFDD` |
| `secondaryText` | `#6B5744` | `#D3BFA6` |
| `accent` (buttons, links, ticks) | `#A84E0C` | `#F0A04B` |
| `onAccent` | `#FFFFFF` | `#241A12` |
| `border` (controls only) | `#8C7355` | `#A88A5E` |
| `selectedBackground` | `#FFF1D9` | `#573F26` |
| `surface` (messages, stepper value) | `#F6ECDA` | `#4A3828` |
| `ringTrack` | `#EAD9B8` | `#59442F` |
| `levelNeutral` | `#F1E9DC` | `#4A3B2D` |
| `levelGood` | `#FBE6C0` | `#59431F` |
| `levelGreat` | `#DDE9CC` | `#35472B` |

## Colours: add

| Token | Light | Dark |
|---|---|---|
| `card` (also the tab bar) | `#FFFFFF` | `#3B2D21` |
| `divider` | `#F0E4CF` | `#59442F` |
| `sun` | `#F2B544` | `#F2B544` |
| `onSun` | `#3B2A1A` | `#241A12` |
| `scoreArc` (also progress bars) | `#BD5D14` | `#F0A04B` |
| `areaCircle` (behind an area's icon; decoration only) | `#DCEBF7` | `#2E3A5A` |
| `highlight` (quit plan's day card, the heart's circle in the health agreement; part 5) | `#FFE6B3` | `#59431F` |

Dark mode follows the phone. Busy or disabled buttons: `surface` fill, `border` edge, `secondaryText` label. Don't fade them to 40%: in dark that leaves the label at 2.4:1.

## Name

"Hale" comes from one place, so it can change. The score label is "Your score", with no name.

## Text

System font. Title 29/36, section 21/27, body 17/23, secondary 15/20 (size/line height). Tab label stays 14, as in the README and RF-109; the drawings show 15. Headings and buttons use weight 600, never 700.

## Shapes and spacing

- `radius.card` 28, with no border or shadow. `radius.button` 28. `radius.answer` 26 for single-choice and text answers; `radius.face` 20.
- `primaryButtonHeight` 56; secondary buttons the same.
- Spacing stays: 16 screen, 8 item, 16 card, 24 section. `spacing.cardGap` 12 between cards.
- Cards on Home, Me and other screens draw their own 1-point border today. Give them the `card` fill instead. Keep borders on controls.

## Score sun

- Size 120 (`scoreRing` in `consts/home.ts`), large text 150. Ring stroke 7.5. Score number: size 39 at 120, 48 at 150.
- The arc shows the exact score, clockwise from the top, with round ends.
- Sun radius, as a share of the ring's radius: 0.57 + 0.23 × score / 100. It is never smaller than its number.
- Paused: ring and two bars. No score yet: ring and sprout. Never a horizon, face or grey sun.
- `react-native-svg` is needed; it isn't installed. Expo SDK 58 pins 15.16.0; adding it needs a native rebuild.

## Illustrations

- Only on Welcome, empty states, a finished check-in and the last setup step. Never on Need help, agreements, deletion or health readings.
- Flat shapes, no outlines, no people. House, garden, cup, plants. The sun is always whole and high.
- Dark: Welcome shows an evening garden with a high moon and lit windows, no sun. Drawing colours are in `dark-1.html` and `dark-3.html`.
- Need help in dark: all sentences use `text`, none `secondaryText`.
- Decorative only: hidden from screen readers.

## Launch and icon

Launch background `#DCEBF7` with the icon art, no text. Dark: `#1B2340` with `ios-dark.svg`. Set in `app.config.ts`.
