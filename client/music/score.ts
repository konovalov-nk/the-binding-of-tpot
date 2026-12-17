import type { Instrument, Song, Track } from 'plonkjs'
import { names, phrase } from './reels.js'

// "Night Tram": rhythm and upgrade voices keep playing through every harmonic change.
const rhythm = {
  kick: 'A1! . . . | . . . A1 | A1 . . . | . . A1 .',
  pulse: 'D2 . A2_ . | . . . .',
  steam: '. . x . | . . x_?65 . | . . x . | . x_?45 . x_',
  snare: '. . . . | x . . . | . . . . | x . . x_?25',
  march: 'D2 - . D3 | . A2 . . | D2 . . A2 | C3 - A2 .',
  fan: '. . . . | . . D5 A5 | . . . . | . . . .',
  power: 'D3+A3 - . . | . . . . | . . A2+E3 . | . . . .',
  rapid: '. x_ . x | . x_ . x_',
  frost: '. . . . | . . . . | . . . . | E6 - - .',
  storm: '. . . . | . . . . | . . . A3 | D4 . A4 .',
  life: 'D4+A4 - - - | - - - - | C4+G4 - - - | - - - -',
  speed: '. . D4 . | . A4 . . | . . E4 . | . A4 . .',
  pierce: '. . . . | E5 - - - | - - . . | . . . .',
  burn: '. . . . | . . . . | A3 . C4 D4 | . . . .',
}

const voices: Record<string, Instrument> = {}
for (const name of names) {
  voices[`${name}.lead`] = {
    wave: 'triangle',
    decay: 0.13,
    sustain: 0.36,
    release: 0.14,
    volume: 0.22,
  }
  voices[`${name}.bass`] = { wave: 'triangle', volume: 0.205, decay: 0.16, sustain: 0.42 }
  voices[`${name}.pad`] = { wave: 'sine', attack: 0.15, sustain: 0.5, release: 0.48, volume: 0.075 }
}

// One uninterrupted plonk timeline. On beat four, leave the foreground to an
// open fifth or fourth: it can resolve into any of the next bar's chords.
function bar(index: number) {
  const section: Record<string, Track> = { ...rhythm }
  for (const name of names) Object.assign(section, phrase(name, index))
  const pickup = ['A4+E5', 'D4+A4', 'G4+D5', 'E4+A4'][index]
  section.link = `. . . . | . . . . | . . . . | ${pickup} - - -`
  return section
}

export const theme: Song = {
  key: 'D dorian',
  bpm: 108,
  swing: 0.09,
  instruments: {
    ...voices,
    link: { wave: 'sine', attack: 0.045, decay: 0.18, sustain: 0.44, release: 0.31, volume: 0.1 },
    kick: { wave: 'sine', drop: 23, decay: 0.13, sustain: 0, volume: 0.25 },
    pulse: { wave: 'sine', drop: 10, decay: 0.16, sustain: 0, volume: 0.21 },
    steam: { wave: 'noise', decay: 0.052, sustain: 0, volume: 0.21 },
    snare: { wave: 'noise', decay: 0.12, sustain: 0, filter: { cutoff: 3050 }, volume: 0.26 },
    march: { wave: 'sawtooth', filter: { cutoff: 460, sweep: 680 }, volume: 0.16 },
    fan: { wave: 'triangle', decay: 0.09, sustain: 0.18, pan: 0.38, volume: 0.16 },
    power: { wave: 'square', filter: { cutoff: 490 }, volume: 0.085 },
    rapid: { wave: 'noise', decay: 0.035, sustain: 0, pan: 0.2, volume: 0.275 },
    frost: { wave: 'sine', decay: 0.3, release: 0.38, sustain: 0.1, pan: -0.5, volume: 0.09 },
    storm: { wave: 'square', decay: 0.08, sustain: 0, filter: { cutoff: 1350 }, volume: 0.095 },
    life: { wave: 'sine', attack: 0.15, release: 0.25, volume: 0.092 },
    speed: { wave: 'triangle', decay: 0.08, sustain: 0.16, pan: -0.25, volume: 0.17 },
    pierce: { wave: 'sine', attack: 0.045, vibrato: 7, volume: 0.1 },
    burn: { wave: 'sawtooth', filter: { cutoff: 720, sweep: 1100 }, decay: 0.12, volume: 0.09 },
  },
  sections: { a: bar(0), b: bar(1), c: bar(2), d: bar(3) },
  order: ['a', 'b', 'c', 'd', 'a', 'b', 'c', 'd'],
}
