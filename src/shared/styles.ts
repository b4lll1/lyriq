// Style catalogue (metadata only — renderers live in the renderer process).

export type StyleFamily = 'Kinetic type' | 'Motion scenes' | 'Native design'

export interface StyleMeta {
  id: string
  name: string
  family: StyleFamily
  description: string
  /** gradient used behind previews: [from, via, to] */
  gradient: [string, string, string]
  ownColors?: boolean
}

export const STYLE_LIST: StyleMeta[] = [
  {
    id: 'ship',
    name: 'Ship',
    family: 'Kinetic type',
    description: 'Words land one by one on a wall that drifts through 3D space.',
    gradient: ['#0d3b66', '#1f6f8b', '#e07a3f']
  },
  {
    id: 'fisheye',
    name: 'Fisheye',
    family: 'Kinetic type',
    description: 'A tight stack of three words, bulging through a glass lens.',
    gradient: ['#3a0d5c', '#9b1d6e', '#f08a4b']
  },
  {
    id: 'visual',
    name: 'Visual',
    family: 'Kinetic type',
    description: 'A centred stack of words, each with its own icon when it has one.',
    gradient: ['#0b4d4a', '#138a72', '#d9c45a']
  },
  {
    id: 'fisheye-visual',
    name: 'Fisheye Visual',
    family: 'Kinetic type',
    description: 'The Fisheye lens, with icons riding beside the words.',
    gradient: ['#4a0b1e', '#b3263a', '#f39c4a']
  },
  {
    id: 'codestyle',
    name: 'Codestyle',
    family: 'Motion scenes',
    description: 'Every lyric is typed out as code under a blinking red cursor.',
    gradient: ['#0c1330', '#27264f', '#c2413b']
  },
  {
    id: 'codestyle-visual',
    name: 'Codestyle Visual',
    family: 'Motion scenes',
    description: 'Codestyle, with icons dropped in beside the words.',
    gradient: ['#141038', '#3b2a8a', '#a13fa8']
  },
  {
    id: 'branches',
    name: 'Branches',
    family: 'Motion scenes',
    description: 'A line draws itself, and each word lights a node on it.',
    gradient: ['#04140c', '#0d3d26', '#3fae6e']
  },
  {
    id: 'web',
    name: 'Web',
    family: 'Motion scenes',
    description: 'Each line is spun into a spider web, one strand per word.',
    gradient: ['#2a1206', '#7a3a12', '#e0913f']
  },
  {
    id: 'constellation',
    name: 'Constellation',
    family: 'Motion scenes',
    description: 'Each line is traced across the sky as a constellation, star by star.',
    gradient: ['#0a0b2e', '#2b2370', '#7b5bd6']
  },
  {
    id: 'native',
    name: 'Native Design',
    family: 'Native design',
    description: 'The song as a message thread, with a bubble for every line.',
    gradient: ['#0a2a6b', '#1f63d6', '#7fb8ff'],
    ownColors: true
  }
]

export const STYLE_BY_ID: Record<string, StyleMeta> = Object.fromEntries(STYLE_LIST.map((s) => [s.id, s]))
