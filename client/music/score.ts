import type { Song } from 'plonkjs'

// "Night Tram", D Dorian. Each section is one bar; the second pass answers the first.
// The optional voices share a D/A pedal and leave space for the attack cues.
const rhythm = {
  kick: 'A1! . . . | . . . A1 | A1 . . . | . . A1 .',
  pulse: 'D2 . A2_ . | . . . .',
  steam: '. . x . | . . x_ . | . . x . | . x_ . x_',
  snare: '. . . . | x . . .',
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

export const theme: Song = {
  key: 'D dorian',
  bpm: 108,
  swing: 0.09,
  instruments: {
    lead: { wave: 'triangle', decay: 0.13, sustain: 0.36, release: 0.14, volume: 0.22 },
    bass: { wave: 'triangle', volume: 0.205, decay: 0.16, sustain: 0.42 },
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
  sections: {
    quay: {
      ...rhythm,
      bass: 'D2 - . . | A2 . D3 . | D2 - . . | . A2 . C3',
      lead: [
        'D5 - . A4 | . . F4 . | G4 - A4 . | . . . .',
        'D5 - A4 . | F4 . . . | G4 A4 C5 - | A4 . . .',
      ],
    },
    bridge: {
      ...rhythm,
      bass: 'G2 - . . | D3 . . . | G2 - . D3 | . . B2 .',
      lead: 'B4 - - . | A4 . G4 . | . . D4 - | . . E4 .',
    },
    river: {
      ...rhythm,
      bass: 'C3 - . G2 | . . E3 . | C3 . . . | G2 . . .',
      lead: 'G4 . . E4 | - . G4 . | C5 - . D5 | . . G4 .',
    },
    home: {
      ...rhythm,
      bass: 'A2 - . . | . E3 . . | A2 . . . | . C3 . A2',
      lead: [
        'E5 - . C5 | . A4 . . | . . . . | E4 . F4 .',
        'E5 . C5 . | A4 - G4 . | E4 - - . | . . . .',
      ],
    },
  },
  order: ['quay', 'bridge', 'river', 'home', 'quay', 'river', 'bridge', 'home'],
}
