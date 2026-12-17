# The Binding of Tpot

Play as a kettle in a pixel-art roguelike set in Warsaw. Fight through 25 rooms,
defeat the Limescale King, and get a link to a real electric kettle available
for home delivery in Warsaw.

**[Play in your browser](https://the-binding-of-tpot.br11k.dev/)** ·
[Roadmap](https://github.com/konovalov-nk/the-binding-of-tpot/issues/7) ·
[Good first issue: replay a map by seed](https://github.com/konovalov-nk/the-binding-of-tpot/issues/1)

The game starts in Russian. Select **EN** in the main menu or **English** on
the pause screen to switch languages. You can browse the kettle catalog from
the main menu without starting a run.

## How to play

The first three floors have 6, 8 and 10 rooms, followed by the boss arena.
Each floor has branches, loops and dead ends. Defeat every enemy in a room
to open the doors and reveal two upgrades. Pick one or come back for it
later. All nine effects stack and work together.

**Gold doors** lead to unexplored rooms. **Teal doors** lead back to cleared
rooms. Walk through a doorway or click it to enter the next room from the
opposite side. The map lets you return by the shortest route through cleared
rooms. Loot stays where you left it and broken crates stay broken until you
leave the floor.

Each time you clear a floor, choose a filter to narrow down your kettle search
and earn a combat bonus. Choose a budget or Coffeedesk first, then a heating
mode, then a model. Beat the boss to reveal the product link.

| Action | Controls |
|---|---|
| Move | WASD |
| Fire tears | Hold an arrow key, or hold the left mouse button to aim |
| Dash / toggle auto fire | Space / F |
| Map / pause | M / Esc or P |
| Pick up an upgrade | Walk up to it, click it or press 1 or 2 |
| Advance to the next floor | Press E, then the number of your choice |

On mobile, use the left stick to move and the right stick to fire. Tap the
minimap to see the rooms and available routes.

## Listen to your build

**Night Tram** is an original adaptive score synthesized by
[plonkjs](https://debuff.jp/plonk/). Listen for a double heartbeat as health
drops. Healing quiets it. Clearing rooms strengthens the beat until the floor
is complete. Each district has a home melody and a four-bar chord progression:

| District | Chords | Listen for |
|---|---|---|
| Old Town | Dm · G · C · Am | The opening kettle motif |
| Praga North | G · Em · Am · D7sus4 | Syncopated short phrases |
| Vistula Bank | C · G · Am · F | A higher, sustained melody |
| Scale Palace | Am · F · Dm · Em | An octave jump and a marching bass |

Even in one room, the music moves between the home theme and two contrasting
episodes, **Lanterns** and **Rain**, shuffled in pairs so both get a turn.
After four bars the chance of a change
is 30%. If the theme stays, the next chance is 70% at eight bars and 100% at
twelve. A separate random stream seeded from the run keeps these choices
independent of enemy and loot rolls.

On the last beat of each bar, two shared notes connect the harmonies.
The next floor takes priority at the next available transition. The tempo
changes gradually, while percussion and upgrade parts keep their place.
Pausing freezes the musical clock. Walking through a door does not reset it.

| Upgrade | Musical change |
|---|---|
| Fan | Two high notes answer the melody |
| Strong tea | Low, open fifths |
| Caffeine | Fast offbeat hi-hats |
| Ice | A high, ringing bell |
| Storm | A rising three-note flourish |
| Honey | Soft sustained chords |
| Mint | A faster tempo and a bouncing counter-melody |
| Strainer | A long, wavering whistle |
| Boiling | A short, buzzy synth riff |

Duplicates bring the same part forward in the mix. Changing rooms preserves
the beat. **Pause** to adjust Music and Effects separately. Both settings
are saved on this device. The speaker button mutes both.

## Build and run

Install Node.js 22.12 or later, npm and [sitekit](https://github.com/konovalov-nk/sitekit-cli).

```sh
npm ci
npm run dev       # Start the sitekit preview server
npm run build     # Build the static site in public/
npm run portable  # Create the-binding-of-tpot.html
```

`npm ci` copies fonts and licenses into `src/assets/vendor/` and compiles
the TypeScript modules into `dist/` for Node tests. `npm run dev` watches
`engine/` and `client/` with esbuild while sitekit serves the page.

**Play offline:** open `the-binding-of-tpot.html` in a browser after running
`npm run portable`. The game uses a local catalog. You only need an internet
connection to visit a retailer.

## How the game works

Start with `Run.step()` in [engine/game.ts](engine/game.ts). Each step covers
1/60 of a second. The hero moves and shoots, enemies respond, and projectiles
hit their targets. The game then resolves deaths and decides whether to open
the doors. Order matters: if the hero and the last enemy die on the same
step, the player loses.

```text
Keyboard, mouse, touch → client/input.ts
                               ↓
debuff FixedClock → play.update(dt) → Run.step(dt, input)
                                            ↓
                       play.render(draw) ← game state → music/mix.ts
                               ↓
                     Spryte + DOM overlays
```

[`client/main.ts`](client/main.ts) starts a [debuff](https://debuff.jp/)
`Game` for each run. Its [play scene](client/play.ts) handles every room,
including the boss arena. The clock caps catch-up at 100 ms per frame.
The map and pause menu stop the loop; returning redraws the room without
advancing combat. `inspect()` returns a snapshot for debugging.

The simulation in `engine/` has no browser or framework dependencies.
It sends named sound events through `run.sound`. You can
therefore run combat directly in Node. After `npm ci`, try this from the
repository root:

```sh
node --input-type=module <<'JS'
import { Run } from './dist/engine/game.js'
import { tick } from './dist/engine/input.js'

const run = new Run(6)
for (let i = 0; i < 60; i++) run.step(tick, { x: -1, fire: [1, 0] })
console.log(run.hero.x, run.hero.hp, run.shots.length)
JS
```

| Change | Where to start | Tests |
|---|---|---|
| Floor generation, routes and entrances | `engine/floor.ts`, `Run.travel()` | `tests/campaign.test.mjs` |
| New enemy | `stats` and `encounter()` in `engine/floor.ts`, behavior in `engine/enemies.ts` | `tests/combat.test.mjs` |
| Upgrade | `relics` in `floor.ts`, `Run.grant()`, `player.ts` or `projectiles.ts`; description in `client/lang.ts`, icon in `client/map.ts` | `tests/combat.test.mjs`, `tests/match.test.mjs` |
| Collisions and crates | `engine/arena.ts` | `tests/campaign.test.mjs` |
| Sprites and effects | `src/assets/art/actors.png` (40×40 frames), `client/actors.ts`, `client/render.ts`, `engine/particles.ts` | `tests/browser.mjs` |
| Attack sounds | `client/sound.ts` maps events to Web Audio notes | `tests/sound.test.mjs` |
| Adaptive music | `client/music/score.ts` for instrumentation, `mix.ts` for game state | `tests/music.test.mjs` |
| Evolving themes | `client/music/reels.ts` for phrases, `director.ts` for choices, `player.ts` for transitions | `tests/reels.test.mjs` |
| Screens and text | `client/screens.ts`, `map.ts`, `hud.ts`, `lang.ts` | `tests/browser.mjs` in both languages |

For example, when adding a ranged enemy, first test its projectile count and
time between shots in `combat.test.mjs`. Then add animation frames, a hint
in `help()` and a sound. Use `run.random()` for decisions that affect combat.
Use a separate source of randomness for sparks and sounds so they cannot
change enemy positions or loot for a given seed.

## Kettle catalog

[engine/offers.ts](engine/offers.ts) contains a dated snapshot of prices and
stock. Prices exclude delivery. At checkout, select **Kurier** and enter
your Warsaw postal code to confirm shipping costs and delivery dates.
See the delivery terms for [Morele](https://www.morele.net/sposoby-dostawy-i-platnosci/),
[Mi Store](https://mi-store.pl/Dostawa-i-platnosci-clinks-pol-42.html) and
[Coffeedesk](https://www.coffeedesk.pl/obsluga-klienta/dostawa-i-platnosci/).
The Sage STM800 holds 1.5 L when heating water and 1.2 L when brewing tea.

Run `npm run check:stock` to verify `InStock` status and prices in PLN against
product page metadata and check the delivery terms for courier service.
Review specifications and shipping rates manually before updating the snapshot
date. If a price crosses a budget threshold, review the product pairs and run
`npm test`.

## Tests and code quality

```sh
npm test
npm run format    # Apply Prettier
npm run quality
npm run test:mutation
npx playwright install chromium --only-shell
npm run test:browser
npm run portable
node tests/browser.mjs "file://$PWD/the-binding-of-tpot.html"
node tests/browser.mjs https://the-binding-of-tpot.br11k.dev/
```

`npm run check` runs the quality checks, Node tests, mutation tests, build and
Playwright suite. GitHub Actions runs `npm run quality`, `npm test` and
`npm run test:mutation` on pushes and pull requests.

`quality` checks strict TypeScript, ESLint with SonarJS, Prettier formatting
and the language of the Coherence catalog.
Source files, tests and tools share two limits per function: **5 points of
cognitive complexity and 60 lines** excluding blank lines and comments.
Modules in `engine/` can only import sibling modules statically.
`tests/quality.test.mjs` checks these rules with examples, including functions
that score 5 and 6.

### Mutation tests

A test can move the hero and still miss a reversal of the vertical controls.
[Henka](https://debuff.jp/henka/) makes one change at a time to
`engine/input.ts` or `client/music/director.ts`. The [Node adapter](tools/mutate.mjs)
tests a clean copy first. It then compiles each change in a temporary directory
and starts the controls, music and reel tests in a fresh process.

Open `.coherence/runs/henka/missed.txt` to find changes that no test detected.
Add an assertion about the affected behavior. If a change preserves the
contract, document the reason in `harmless`. For example, the dominant
component of the stick outside the dead zone cannot be zero. Henka still
tests these changes and reports a failure as `brittle`. A missed fault,
a brittle test or an incomplete run fails the check. `outcomes.json`
contains the full report.

### Other checks

To enable the [SonarQube quality gate](https://github.com/konovalov-nk/the-binding-of-tpot/issues/6),
add `SONAR_TOKEN` as a GitHub Actions secret. Set `SONAR_ORGANIZATION` for
Cloud or `SONAR_HOST_URL` for a self-hosted server, then set `SONAR_PROJECT_KEY`
to enable the `sonar` job. Configure exclusions in `sonar-project.properties`
and the S3776 threshold in the JavaScript and TypeScript quality profiles.
To scan for secrets locally, run `sonar analyze secrets engine client tests tools`.

The local browser suite uses Python 3 to serve the site. Playwright clears
all 25 rooms in both languages with auto fire, selects the Fellow Clyde and
checks the store link, restart, manual controls and both touch sticks.
It also measures the Web Audio output with effects muted to check that
music starts, goes silent on pause and returns on resume.
Screenshots go to `.coherence/runs/browser/` for local tests and
`.coherence/runs/published/` for an external URL.

## Coherence specifications

[.coherence/catalog.jsonl](.coherence/catalog.jsonl) contains 10 specifications,
13 `depends_on` relationships, 22 acceptance criteria and their `verified_by`
links to test commands.

| Slugs | Coherence level | `SPEC-tpot-` suffixes |
|---|---|---|
| `gameplay/run`, `gameplay/exploration`, `gameplay/kettles` | product | run, explore, shop |
| `system/floors`, `system/combat`, `system/render`, `system/music` | system | floors, combat, view, music |
| `foundation/input`, `foundation/audio`, `foundation/build` | foundation | input, audio, build |

### Specification language

Write the reason in Coherence before you describe the method. Use this format
for the description of each specification:

```text
Why:
The player can stay in one room for a long time. Room changes do not measure the duration of a theme.

How:
The music clock counts bars at the current tempo. A pause stops the count.
```

Give each acceptance criterion an observable result and link it to a test.
After a change, check the live development database and export it for CI:

```sh
npm run lint:specs -- --live
coherence-bootstrap db export-jsonl --env dev --out .coherence/catalog.jsonl
npm run lint:specs
```

The [language check](tools/spec-language.mjs) uses a pinned version of
[ste-lint](https://www.npmjs.com/package/@mark1russell7/ste-lint) for a subset
of the **ASD-STE100 Issue 9** rules. It checks titles, descriptions, acceptance
criteria and link notes. Checks include sentence length (20 words for
instructions, 25 for descriptions), paragraph length, modal verbs and
semicolons. The `Why` and `How` sections and terms such as `hero` and
`upgrade` are project conventions. Each finding gives the record ID and field.

The default check works offline without a model or the official dictionary.
For a vocabulary check, set `STE_DICTIONARY` to the path of a local JSON
dictionary in the `ste-lint` format. Use a copy outside the repository.
Review the accuracy of the reason, the meaning of words in context and the
technical terms against [the standard](https://www.asd-ste100.org/).
[A clean report does not certify conformity.](https://www.asd-ste100.org/STEsoftware.html)

### Verification and restore

To verify all specifications (`shop` requires internet access):

```sh
for spec in run explore shop floors combat view music input audio build; do
  coherence-bootstrap verify-spec "SPEC-tpot-$spec" || break
done
```

To restore the catalog in a fresh clone, start with an empty database and
a running user-level Dolt server (`$XDG_RUNTIME_DIR/coherence/dolt.tcp_port`).
The restore script imports records through `coherence-bootstrap` and uses
`dolt sql` for relationships because the importer currently omits the
required `spec_relations.note` field.

```sh
coherence-bootstrap project init --slug binding-of-tpot
coherence-bootstrap migrate
npm run specs:restore
```

## Publishing

Publishing to `the-binding-of-tpot.br11k.dev` requires a pgs.sh account with
a registered SSH key and a Cloudflare token for the `br11k.dev` zone. Import
`PGS_USER`, `CLOUDFLARE_API_TOKEN` and optionally `PGS_IDENTITY` from a
local environment file once with `sitekit setup`.

```sh
sitekit setup /path/to/settings.env
npm run check
sitekit publish --dry-run
sitekit publish
```
