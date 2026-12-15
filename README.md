# Night Shift ATC

**[Play in your browser](https://eric-rolph.github.io/night-shift-atc/)** · [Storm Rescue](https://eric-rolph.github.io/night-shift-atc/rescue.html)

[![An air traffic controller watches a passenger plane through the rain](docs/art/night.webp)](https://eric-rolph.github.io/night-shift-atc/)

Boston Center, December 1963. A DC-6 is carrying the last holiday travelers home. The trains stopped at noon. By New Year's Eve you'll have to fit departures between arrivals while a plow crosses the runway and a storm drifts over the Gulf of Maine.

## Your first call

1. Choose **Start watch**. Ocean 17 is already selected. Set **3,000 ft** and press **Direct → BOS**. The clock starts when you send the route.
2. Listen for the final call. The green **Clear to land** key lights up once the aircraft reaches the requested level with eight seconds or less to go. Press it before the aircraft arrives.
3. Choose the next paper strip or select the plane on the scope. Tap turns to plan a detour, then tap the destination. You can also draw the whole route. Plotting slows time to a quarter of normal speed.
4. Open the **Runway board** to stop the clock, read the next calls and check closures. Each arrival or departure occupies a runway for five game seconds. Amber previews your order. Red marks a conflict or closure. Try a speed change and watch the bars move.
5. Departures use the runway on release. Set their climb and **Hand off** when the next controller is ready. An unconfirmed arrival circles back. Hold and release to buy time. Check the fuel clock before making anyone wait.

The colored edge on each strip distinguishes arrivals from departures. Each strip also prints ARR or DEP. The callsign, altitude, seconds until fuel reserve, type and speed update in flight. The selected aircraft's route shows time marks three seconds apart. An X warns of a possible close pass. Different levels can keep crossing flights apart.

## Modes

- **Duty roster** covers 52 flights across seven watches. The first two teach arrivals and departures. Subsequent watches introduce conflicting paths, landing order, weather, closures and a New Year's Eve rush. Try them in any order. Meet both targets when a clean-flight goal is shown. A clean flight avoids close passes, storms and missed clearances.
- **Free play** generates 5, 8, 12 or 16 flights with three traffic rates and three weather options. Keep the schedule number to practice the same flights. Change the weather to try the same traffic under different conditions.
- **Daily watch** gives every player the same ten calls until midnight UTC.
- **Storm Rescue** preserves the original six rescue scenarios, a separate daily challenge and endless Overtime mode with its own rules. Draw paths to any open field. Save as many people as you can before fuel runs out.

Earn a star for passing. To earn two, handle every flight and keep at least the handled target number clean. Earn all three by finishing every flight cleanly. Fuel left and clean streaks add points. Career stars raise your rank. Your current ATC watch, best scores, stars and sound settings stay in the browser. Only one active ATC watch is saved at a time.

## Controller keys

| Keys | Action |
| --- | --- |
| 1–9 | Select a strip from left to right or top to bottom |
| A / S / D / F | Set 3,000 / 6,000 / 9,000 / 12,000 feet |
| Z / C / V | Slow / cruise / fast |
| Arrows, Enter | Place a turn. Hold Shift for finer movement. |
| Backspace / Esc | Undo a turn or clear a draft |
| E / H | Send the active command or toggle a hold |
| R / X | Rewind up to eight seconds or cycle 1×, 2× and ½× |
| Space / M / ? | Pause, mute, field manual |

The radio portrait opens the text log and voice toggle. Brief automatic slowdowns for calls and potential conflicts can be switched off in the pause menu. Storm Rescue has its own keyboard guide.

## Run and test

The game is a static site in `docs/`. No build step, service account, network API or tracking. GitHub Pages serves this directory directly from `main`.

```sh
python -m http.server 8764 --directory docs --bind 127.0.0.1
```

Open [the game locally](http://127.0.0.1:8764/). Use Node.js 22 or newer for the game rules and Python Playwright for the optional Chrome tests.

```sh
node --test
python -m pip install playwright
python tests/atc_smoke.py
python tests/browser_smoke.py
```

Each browser check accepts a full URL as its first argument. The rescue URL ends in `rescue.html`. To use Playwright's own Chromium, run `python -m playwright install chromium` and add `--channel chromium` to the tests.

## Design and credits

This is a fictional civilian game inspired by early jet travel. Airspace, times, altitude changes, radio dialogue, spacing and runway rules are simplified for play. It is unsuitable for flight training or navigation.

Night Shift began as a [rescue game in the SAGE simulator project](https://github.com/eric-rolph/an-fsq7-sage-simulator). This independent edition has a new controller career. The animated scope and coastline are drawn in code. The cover and radio portraits are original AI-generated illustrations. The four synthesized pilot voices are short performances of original lines and can paraphrase the text log. Routine calls may be skipped during a burst of traffic. [Voice credits](docs/voices/CREDITS.txt) and [font licenses](docs/fonts) ship with the game.

[MIT license](LICENSE)
