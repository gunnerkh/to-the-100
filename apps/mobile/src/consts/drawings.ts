import type { ColorScheme } from './theme'

// Colours used only inside pictures (docs/design/looks-2026-12-25: look-a, screens-2, dark-1, dark-3). Text and controls
// never use them.
export type DrawingColors = {
  // The five faces are the same yellow in light and dark; eyes and mouth are `onSun`.
  face: string
  sprout: { stem: string; leaf: string; lightLeaf: string }
  // The round patch behind the tea and the phone.
  glow: string
  shelf: string
  tea: { cup: string; tea: string; dot: string; steam: string; saucer: string; pot: string; potEdge: string }
  phone: { body: string; screen: string; line: string; pot: string; potEdge: string }
  // The icons beside the health agreement's points. The third, "not allowed", is `text`.
  agreement: { heart: string; bin: string }
}

export const drawingColors: Record<ColorScheme, DrawingColors> = {
  light: {
    face: '#F9CF7A',
    sprout: { stem: '#58783F', leaf: '#7FA05F', lightLeaf: '#94B473' },
    glow: '#FFE6B3',
    shelf: '#8A6246',
    tea: { cup: '#C9692F', tea: '#7A3E14', dot: '#FFE6B3', steam: '#FFFFFF', saucer: '#FFF8EC', pot: '#FFF8EC', potEdge: '#F1DDB8' },
    phone: { body: '#6B5744', screen: '#FFFFFF', line: '#EAD9B8', pot: '#C9692F', potEdge: '#A84E0C' },
    agreement: { heart: '#C9692F', bin: '#58783F' },
  },
  dark: {
    face: '#F9CF7A',
    sprout: { stem: '#7C9E5C', leaf: '#8FB26C', lightLeaf: '#A6C785' },
    glow: '#4A3724',
    shelf: '#A0754F',
    tea: { cup: '#D2743A', tea: '#7A3E14', dot: '#FFE6B3', steam: '#FBEFDD', saucer: '#F1DDB8', pot: '#F1DDB8', potEdge: '#D9C096' },
    phone: { body: '#D3BFA6', screen: '#241A12', line: '#A88A5E', pot: '#D2743A', potEdge: '#E58A4C' },
    agreement: { heart: '#F0A04B', bin: '#A6C785' },
  },
}

export type GardenColors = {
  sky: string
  backHill: string
  frontHill: string
  wall: string
  roof: string
  chimney: string
  door: string
  window: string
  trunk: string
  leaves: string
  path: string
  petals: string
  flowerCentre: string
}

// Welcome: a sunny morning in light, a calm evening with lit windows in dark.
export const gardenColors: Record<ColorScheme, GardenColors> = {
  light: {
    sky: '#DCEBF7',
    backHill: '#C3D7A4',
    frontHill: '#9DBB7A',
    wall: '#FFF8EC',
    roof: '#C9692F',
    chimney: '#A84E0C',
    door: '#8A6246',
    window: '#F2B544',
    trunk: '#8A6246',
    leaves: '#6F9159',
    path: '#FFF0D2',
    petals: '#FFFFFF',
    flowerCentre: '#E08A3C',
  },
  dark: {
    sky: '#26315A',
    backHill: '#3C5440',
    frontHill: '#4C6A48',
    wall: '#E3CFAE',
    roof: '#B5602F',
    chimney: '#8F4A1E',
    door: '#6B4A33',
    window: '#FFC94F',
    trunk: '#7A5A42',
    leaves: '#6B8F5A',
    path: '#B09C78',
    petals: '#EADFC8',
    flowerCentre: '#C9692F',
  },
}

export const cloudColor = '#FFFFFF'
export const moonColor = '#F9E3B0'
export const starColor = '#FBEFDD'
