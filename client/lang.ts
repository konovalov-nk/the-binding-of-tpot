import type { Relic } from '../engine/floor.js'
import type { Offer, Filter } from '../engine/offers.js'

let en = false
try {
  en = localStorage.getItem('tpot-lang') === 'en'
} catch {
  /* private window */
}
export const t = <T>(ru: T, english: T) => (en ? english : ru)
export const specs = (item: Offer) =>
  `${String(item.litres).replace('.', t(',', '.'))} ${t('л', 'L')} · ${item.watts} ${t('Вт', 'W')}`
export const cost = (item: Offer) => `${item.price.toFixed(2).replace('.', t(',', '.'))} zł`
export function switchLanguage() {
  en = !en
  try {
    localStorage.setItem('tpot-lang', t('ru', 'en'))
  } catch {
    /* in-memory only */
  }
}
export const district = (i: number) =>
  t(
    ['Старый город', 'Прага-Пулноц', 'Берег Вислы', 'Дворец накипи'],
    ['Old Town', 'Praga North', 'Vistula Bank', 'Scale Palace'],
  )[i]
export const perk = (id: Relic) => t(...effects[id])
const effects: Record<Relic, [string, string]> = {
  fan: ['Веер: +2 боковые слезы', 'Fan: +2 side tears'],
  power: ['Крепкий чай: +1 урон', 'Strong tea: +1 damage'],
  rapid: ['Кофеин: +35% к темпу', 'Caffeine: +35% fire rate'],
  frost: ['Лёд: +0,8 с замедления', 'Ice: +0.8s slow'],
  storm: ['Гроза: залп при рывке', 'Storm: dash burst'],
  life: ['Мёд: +1 сердце и лечение', 'Honey: +1 heart & refill'],
  speed: ['Мята: +10 к скорости', 'Mint: +10 speed'],
  pierce: ['Сито: пробить ещё цель', 'Strainer: pierce +1 target'],
  burn: ['Кипяток: +50% урона', 'Boiling: +50% damage'],
}
const descriptions = [
  'Glass jug with tea infuser',
  'Steel interior, white body',
  'Silver metal body',
  'Highest wattage in the selection',
  'Glass body, black handle',
  'Grey metal body',
  'Retro cream finish',
  'Double wall, keep-warm mode',
  'Matte body, wooden handle',
  'Wide spout, matte steel',
  'Five settings from 80 to 100 °C',
  '1.5 L water, 1.2 L with infuser',
]
export function detail(item: Offer | Filter) {
  const filters = {
    coin: 'Morele and Mi Store',
    gems: 'Morele',
    cup: '314.99–1,099 zł',
    fire: 'One button, no adjustments',
    snow: 'Select the temperature',
  }
  return t(item.detail, 'store' in item ? descriptions[item.id] : filters[item.icon])
}
export const title = (o: Offer | Filter) =>
  'name' in o
    ? o.name
    : t(
        o.title,
        {
          coin: 'Up to 150 zł',
          gems: '151–320 zł',
          cup: 'Coffeedesk',
          fire: 'Boil only',
          snow: 'Adjustable',
        }[o.icon],
      )
export const deliveryText = (name: Offer['store'], ru: string) =>
  t(
    ru,
    {
      Morele: 'Courier from 14.99 zł',
      'Mi Store': 'DPD from 13 zł',
      Coffeedesk: 'Free from 199 zł',
    }[name],
  )
