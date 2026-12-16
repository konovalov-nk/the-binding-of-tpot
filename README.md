# [The Binding of Tpot](https://the-binding-of-tpot.br11k.dev/)

2D-рогалик на PixiJS. Три этажа Варшавы (6, 8 и 10 комнат) и зал Короля
накипи. Двери открываются, когда в комнате не осталось врагов. Выбирай
один из двух предметов: все девять эффектов можно сочетать и накапливать.
На каждом этаже есть развилки, кольцевой маршрут и тупики. Золотой свет
из двери ведёт к врагам, бирюзовый — в зачищенную комнату. Иди в проём
или нажми на него: чайник войдёт с противоположной стороны соседней комнаты.
С карты можно вернуться за добычей по кратчайшему пути через зачищенные
комнаты. Предметы и разбитые ящики сохраняют состояние до конца этажа.
После каждого этажа выбери фильтр с бонусом: бюджет или Coffeedesk,
режим нагрева, затем модель. После победы появится прямая ссылка на товар.
Каталог доступен из меню. Язык RU/EN меняется в меню и в паузе.

**Играть локально:** после `npm run portable` открыть `the-binding-of-tpot.html` в браузере. Внутри игры
нет сетевых запросов к магазинам. Интернет нужен для перехода к продавцу.

| Действие | Клавиши |
|---|---|
| Движение | WASD |
| Стрельба слезами | Удерживать стрелку, для точного прицела — ЛКМ |
| Рывок / автоогонь | Пробел / F |
| Карта / пауза | M / Esc или P |
| Подобрать предмет | Подойти, нажать на предмет или 1/2 |
| Перейти на следующий этаж | E, затем номер варианта |

На телефоне левый стик отвечает за движение, правый за огонь.
Коснись мини-карты, чтобы увидеть комнаты и доступные переходы.

## Сборка

Node.js 22.12+, npm и установленный [sitekit](https://github.com/konovalov-nk/sitekit-cli).
`npm ci` копирует PixiJS, шрифты и лицензии в `src/assets/vendor/` и
компилирует `engine/*.ts` в `src/assets/engine/`. При правках TypeScript
в режиме разработки запусти `npx tsc --watch` во втором терминале.

```sh
npm ci
npm run dev       # предпросмотр sitekit
npm run build     # статическая версия в public/
npm run portable  # один автономный файл the-binding-of-tpot.html
```

Для публикации `the-binding-of-tpot.br11k.dev` нужны аккаунт pgs.sh с
зарегистрированным SSH-ключом и токен Cloudflare для зоны `br11k.dev`.
В `sitekit` можно один раз импортировать настройки из своего файла с
`PGS_USER`, `CLOUDFLARE_API_TOKEN` и при необходимости `PGS_IDENTITY`:

```sh
sitekit setup /путь/к/настройкам.env
npm run check
sitekit publish --dry-run
sitekit publish
```

## Магазины

`src/assets/offers.js` — снимок цен и наличия, а не запрос при каждом запуске.
Цены указаны без доставки. При заказе выбрать **Kurier** и ввести индекс в
Варшаве. Условия: [Morele](https://www.morele.net/sposoby-dostawy-i-platnosci/),
[Mi Store](https://mi-store.pl/Dostawa-i-platnosci-clinks-pol-42.html),
[Coffeedesk](https://www.coffeedesk.pl/obsluga-klienta/dostawa-i-platnosci/).
Для Sage STM800 объём 1,5 л относится к нагреву воды, для заваривания — 1,2 л.

`npm run check:stock` проверяет статус InStock и цену в PLN по разметке
товарных страниц, а также присутствие курьера в условиях доставки магазинов.
Перед обновлением даты вручную сверить характеристики и тарифы. Если цена
перешла в другую категорию, пересмотреть пары и прогнать `npm test`.

## Проверки и Coherence

```sh
npm test
npm run quality
npx playwright install chromium --only-shell
npm run test:browser
node tests/browser.mjs https://the-binding-of-tpot.br11k.dev/
```

`npm run check` объединяет проверку типов, ESLint, тесты движка, сборку
и Playwright. В GitHub Actions запускаются проверки типов, SonarJS
(когнитивная сложность ≤15) и тесты движка. `sonar-project.properties`
задаёт границы анализа для SonarScanner. Локальная проверка секретов:
`sonar analyze secrets engine src/assets/*.js tests tools`.

Для браузерного теста нужен Python 3 (локальный HTTP-сервер). Playwright
проходит все 25 комнат на обоих языках до Fellow Clyde с автоогнём,
проверяет ссылку, перезапуск, ручное управление и два стика. Скриншоты —
`.coherence/runs/browser/` или `.coherence/runs/published/` для внешнего URL.

В `.coherence/catalog.jsonl` — 9 спецификаций, 11 зависимостей `depends_on`,
15 критериев приёмки и связи `verified_by` с командами:

| Slug | Уровень Coherence | SPEC-tpot-… |
|---|---|---|
| `gameplay/run`, `gameplay/exploration`, `gameplay/kettles` | product | run, explore, shop |
| `system/floors`, `system/combat`, `system/render` | system | floors, combat, view |
| `foundation/input`, `foundation/audio`, `foundation/build` | foundation | input, audio, build |

Проверка всех спек (для `shop` нужен интернет):

```sh
for spec in run explore shop floors combat view input audio build; do
  coherence-bootstrap verify-spec "SPEC-tpot-$spec" || break
done
```

В новом клоне с пустым каталогом и запущенным пользовательским Dolt
(`$XDG_RUNTIME_DIR/coherence/dolt.tcp_port`): скрипт передаёт записи
`coherence-bootstrap`, а связи импортирует через `dolt sql`, так как
текущая версия импортёра пропускает обязательное поле `spec_relations.note`.

```sh
coherence-bootstrap project init --slug binding-of-tpot
coherence-bootstrap migrate
npm run specs:restore
```
