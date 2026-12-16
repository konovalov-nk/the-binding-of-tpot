// The single-file build supplies embedded images via import.meta.art.
export const art = name => import.meta.art?.[name] ?? `/assets/art/${name}.png`
export const image = (name, cls = 'relic') => `<img class="${cls}" src="${art(name)}" alt="">`
