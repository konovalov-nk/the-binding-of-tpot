// Prices are for the product, in PLN. Delivery is quoted separately by the shop.
export const checked = '16.12.2026'
export const stores = {
  Morele: {
    delivery: 'Курьер от 14,99 zł',
    terms: 'https://www.morele.net/sposoby-dostawy-i-platnosci/',
  },
  'Mi Store': {
    delivery: 'DPD от 13 zł',
    terms: 'https://mi-store.pl/Dostawa-i-platnosci-clinks-pol-42.html',
  },
  Coffeedesk: {
    delivery: 'Бесплатно от 199 zł',
    terms: 'https://www.coffeedesk.pl/obsluga-klienta/dostawa-i-platnosci/',
  },
}

type Listing = [
  name: string,
  litres: number,
  watts: number,
  price: number,
  adjustable: boolean,
  detail: string,
  store: keyof typeof stores,
  url: string,
]
const items: Listing[] = [
  [
    'Camry CR 1290',
    2,
    2200,
    64.75,
    true,
    'Стеклянная колба с ситечком',
    'Morele',
    'https://www.morele.net/czajnik-camry-cr-1290-bialy-15485923/',
  ],
  [
    'Xiaomi Kettle 2 Lite',
    1.5,
    1500,
    88,
    false,
    'Стальная колба, белый корпус',
    'Mi Store',
    'https://mi-store.pl/product-pol-2980-Czajnik-Elektryczny-Xiaomi-Electric-Kettle-2-Lite.html',
  ],
  [
    'Russell Hobbs 26300-70',
    1.7,
    2400,
    147,
    false,
    'Серебристый металлический корпус',
    'Morele',
    'https://www.morele.net/czajnik-russell-hobbs-26300-70-srebrny-9992520/',
  ],
  [
    'Severin WK 3418',
    1.7,
    3000,
    147,
    true,
    'Самый мощный в подборке',
    'Morele',
    'https://www.morele.net/czajnik-severin-wk-3418-srebrny-7564438/',
  ],
  [
    'Bosch TWK70B03',
    1.7,
    2400,
    186.95,
    false,
    'Стеклянный корпус, чёрная ручка',
    'Morele',
    'https://www.morele.net/czajnik-bosch-twk70b03-czarny-5828095/',
  ],
  [
    'Electrolux E5K1-6AN',
    1.7,
    2400,
    229.84,
    true,
    'Серый металлический корпус',
    'Morele',
    'https://www.morele.net/czajnik-electrolux-create-5-e5k1-6an-szary-14831460/',
  ],
  [
    'De’Longhi KBOV2001.BG',
    1.7,
    2000,
    251.71,
    false,
    'Кремовый корпус в стиле ретро',
    'Morele',
    'https://www.morele.net/czajnik-delonghi-kbov2001-bg-kremowy-532068/',
  ],
  [
    'Philips HD9396/90',
    1.7,
    2200,
    316,
    true,
    'Двойные стенки, поддержание тепла',
    'Morele',
    'https://www.morele.net/czajnik-philips-czajnik-elektryczny-hd9396-90-czarny-13342429/',
  ],
  [
    'Wilfa Spring',
    1.7,
    2000,
    314.99,
    false,
    'Матовый корпус, деревянная ручка',
    'Coffeedesk',
    'https://www.coffeedesk.pl/product/28958/Wilfa-Spring-Czajnik-Elektryczny-Czarny',
  ],
  [
    'Fellow Clyde',
    1.5,
    1500,
    409.99,
    false,
    'Широкий носик, матовая сталь',
    'Coffeedesk',
    'https://www.coffeedesk.pl/product/29402/Fellow-Clyde-Czajnik-Elektryczny-Czarny-Mat',
  ],
  [
    'Sage The Smart Kettle',
    1.7,
    2200,
    599,
    true,
    'Пять температур от 80 до 100 °C',
    'Coffeedesk',
    'https://www.coffeedesk.pl/product/18070/Sage-The-Smart-Kettle-Czajnik-Elektryczny-Z-Regulacja-Temperatury',
  ],
  [
    'Sage Tea Maker STM800',
    1.5,
    1840,
    1099,
    true,
    'Для воды 1,5 л, с ситечком 1,2 л',
    'Coffeedesk',
    'https://www.coffeedesk.pl/product/29664/Sage-The-Tea-Maker-Stm800-Czajnik-Elektryczny-Z-Sitkiem-Do-Herbaty',
  ],
]

export const offers = items.map(
  ([name, litres, watts, price, adjustable, detail, store, url], id) => ({
    id,
    name,
    litres,
    watts,
    price,
    adjustable,
    detail,
    store,
    url,
  }),
)
export type Offer = (typeof offers)[number]
export interface Filter {
  title: string
  detail: string
  icon: 'coin' | 'gems' | 'cup' | 'fire' | 'snow'
  accepts: (offer: Offer) => boolean
}
export const prices: Filter[] = [
  {
    title: 'До 150 zł',
    detail: 'Morele и Mi Store',
    icon: 'coin',
    accepts: item => item.price <= 150,
  },
  {
    title: '151–320 zł',
    detail: 'Morele',
    icon: 'gems',
    accepts: item => item.store === 'Morele' && item.price > 150 && item.price <= 320,
  },
  {
    title: 'Coffeedesk',
    detail: '314,99–1 099 zł',
    icon: 'cup',
    accepts: item => item.store === 'Coffeedesk',
  },
]
export const temperatures: Filter[] = [
  {
    title: 'Только кипяток',
    detail: 'Одна кнопка, без настройки',
    icon: 'fire',
    accepts: item => !item.adjustable,
  },
  {
    title: 'С регулировкой',
    detail: 'Можно выбрать температуру',
    icon: 'snow',
    accepts: item => item.adjustable,
  },
]
export function finalists(tier: number, mode: number) {
  return offers.filter(prices[tier].accepts).filter(temperatures[mode].accepts)
}
