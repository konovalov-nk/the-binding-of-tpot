// The standalone build supplies embedded images via import.meta.art.
declare global {
  interface ImportMeta {
    art?: Record<string, string>
  }
}
export const art = (name: string) => import.meta.art?.[name] ?? `/assets/art/${name}.png`
export const image = (name: string, cls = 'relic') =>
  `<img class="${cls}" src="${art(name)}" alt="">`
