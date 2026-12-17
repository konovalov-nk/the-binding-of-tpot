import { circle, type Point } from './arena.js'

export type Effect = 'dash' | 'hurt' | 'impact' | 'heal' | 'spark'
export interface Particle extends Point {
  kind: Effect
  vx: number
  vy: number
  life: number
}

// Cosmetic randomness is independent of the room seed.
export function burst(particles: Particle[], target: Point, kind: Effect, count = 7) {
  for (let i = 0; i < count; i++) {
    const direction = Math.random() * circle
    const speed = 12 + Math.random() * 60
    particles.push({
      x: target.x,
      y: target.y,
      kind,
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed,
      life: 0.12 + Math.random() * 0.27,
    })
  }
}

export function updateParticles(particles: Particle[], dt: number) {
  return particles.filter(particle => {
    particle.x += particle.vx * dt
    particle.y += particle.vy * dt
    particle.life -= dt
    return particle.life > 0
  })
}
