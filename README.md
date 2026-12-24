[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/nana-radiant/open-world-20261224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/nana-radiant/open-world-20261224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Built for make.fun's [Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000) bounty.

# Embervale — The Lantern Road

An original open-world adventure in a hand-laid valley of 4200 × 3200 units.
Emberhollow village and its Lantern Clock Tower sit at the crossroads of the
Lantern Road, which winds past Petal Windmill and the Bramblewood Shrine,
across Sarn Bridge over the river, through the Sunspill desert and its oasis,
down to Gullreach Harbor and its lighthouse — and up the snow slopes of
Mount Cindrel to the Sky Bell. Lake Miren, Cindrel Falls, Hollowbrook Farm
and a dozen named landmarks fill the map between.

A six-quest story carries you across the whole world: take Elder Mara's
errand, gather sunpetals, deliver a parcel to the harbor, light three
beacons, ring the Sky Bell, and come home for the festival. Cross the valley
on foot, drive the village cart, or sail the harbor boat up the river and
across the lake. Eight named villagers wander their homes and talk; coins
and apples hide off the road; day turns to dusk and night, lamps and
fireflies come out, and the lighthouse beam sweeps the bay.

Everything is drawn with Canvas 2D shapes and every sound is synthesized
with WebAudio — no libraries, no assets, no network requests. Open
`game/index.html` in desktop Chrome and play, or serve it locally:

```sh
node serve.ts   # then open http://localhost:8080
```

## Controls

- **WASD / arrow keys** or **click / tap** — walk (touch joystick on mobile)
- **Shift** — sprint (stamina) · **E** — talk, read signs, light beacons, ring the bell
- **F** — drive the village cart / sail the harbor boat, and hop off again
- **M / Tab** — full map with landmarks and your gold quest route
- **P / Esc** — pause · **H** — help · **N** — sound on/off · **R** — restart (in pause)

The minimap always shows terrain, roads, landmarks, your position and the
objective; the gold dotted route follows the Lantern Road network to your
current quest.

## Layout

- `game/index.html` — page shell; loads the four source files below
- `game/src/world.js` — geography, road graph and routing, landmarks, scenery generation
- `game/src/render.js` — painted terrain, sprites, lighting, HUD, minimap and full map
- `game/src/main.js` — state, input, movement, vehicles, quests, NPCs, day/night
- `game/src/audio.js` — synthesized folk loop and sound effects
- `screenshots/` — four staged scenes (`?shot=1..4&seed=1`, listed in `shots.json`)
