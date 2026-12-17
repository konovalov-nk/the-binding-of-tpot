// Each line is a four-bar phrase. All six share the white-key collection, but
// resolve to different tonal centres. The last beat belongs to the shared pickup.
export const reels = {
  oldTown: {
    chords: ['Dm', 'G', 'C', 'Am'],
    melody: [
      'D5 - . A4 | . . F4 . | G4 - A4 .',
      'B4 - - . | A4 . G4 . | . . D4 -',
      'G4 . . E4 | - . G4 . | C5 - . D5',
      'E5 - . C5 | . A4 . . | G4 . F4 .',
    ],
    answer: 'C5 . A4 . | G4 - F4 . | E4 - - .',
  },
  praga: {
    chords: ['G', 'Em', 'Am', 'D7sus'],
    melody: [
      '. . G4 B4 | D5 . . B4 | . A4 G4 .',
      '. E4 . G4 | B4 - . . | . D5 B4 .',
      'A4 . . C5 | . E5 - . | C5 . B4 .',
      '. D5 . A4 | C5 - . G4 | . A4 . .',
    ],
    answer: 'D5 - . C5 | A4 . . G4 | D4 G4 A4 .',
  },
  vistula: {
    chords: ['C', 'G', 'Am', 'F'],
    melody: [
      'E5 - - - | . D5 C5 . | G4 - - .',
      'D5 - - . | B4 . . . | A4 - G4 .',
      'C5 - E5 - | - . A5 - | G5 - E5 .',
      'F5 - - - | E5 - D5 . | C5 - - .',
    ],
    answer: 'A4 - C5 - | F5 - - . | E5 . C5 .',
  },
  palace: {
    chords: ['Am', 'F', 'Dm', 'Em'],
    melody: [
      'A3! . A4 . | E4 A4 . . | C5 . B4 A4',
      'F4! . C5 . | A4 . . F4 | E4 . F4 .',
      'D4! . A4 D5 | . A4 F4 . | D4 . A3 .',
      'E4! . B4 . | G4 B4 . . | E5 . B4 .',
    ],
    answer: 'E4 . E5 . | D5 B4 G4 . | E4 . B3 .',
  },
  lanterns: {
    chords: ['F', 'C', 'Em', 'Am'],
    melody: [
      'A4 . C5 . | . F5 . . | E5 - C5 .',
      'G4 . C5 . | . E5 . . | D5 - G4 .',
      'G4 . B4 . | . E5 . . | B4 . G4 .',
      'A4 - - . | . C5 . B4 | A4 - - .',
    ],
    answer: '. C5 . E5 | A5 - . . | G5 E5 C5 .',
  },
  rain: {
    chords: ['Em', 'Dm', 'C', 'G'],
    melody: [
      '. . B4 . | . G4 - . | E4 . . .',
      '. . A4 . | . F4 - . | D4 . . .',
      '. . G4 . | . E4 - . | C4 . . .',
      '. . D4 . | G4 - A4 . | B4 - - .',
    ],
    answer: 'B4 . . . | A4 . . . | G4 - - .',
  },
} as const

export type Reel = keyof typeof reels
export const names = Object.keys(reels) as Reel[]
export const homes: Reel[] = ['oldTown', 'praga', 'vistula', 'palace']

// Keep inner voices close together when the bass changes register.
const chords = {
  Dm: ['D2', 'A2', 'F4+A4'],
  G: ['G2', 'D3', 'G4+B4'],
  C: ['C3', 'G2', 'E4+G4'],
  Am: ['A2', 'E3', 'E4+C5'],
  Em: ['E2', 'B2', 'G4+B4'],
  F: ['F2', 'C3', 'F4+A4'],
  D7sus: ['D2', 'A2', 'G4+C5'],
}

export function phrase(name: Reel, bar: number) {
  const reel = reels[name]
  const [root, fifth, dyad] = chords[reel.chords[bar]]
  // plonk repeats short patterns to fill a bar, so explicitly rest on beat four.
  const lead = `${reel.melody[bar]} | . . . .`
  return {
    [`${name}.lead`]: bar === 3 ? [lead, `${reel.answer} | . . . .`] : lead,
    [`${name}.pad`]: `${dyad} - - - | - - - - | - - - - | . . . .`,
    [`${name}.bass`]: [
      `${root} - . . | ${fifth} . ${root}_?60 . | ${root} - . . | . . . .`,
      `${root} . . ${fifth} | . . ${root} . | . ${fifth}_?70 . . | . . . .`,
    ],
  }
}
