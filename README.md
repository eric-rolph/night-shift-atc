# Night Shift ATC

Run the night desk at Boston Center in this air traffic control game for your browser. Draw routes, set altitudes and give every flight a turn on the runway before its fuel runs low.

**[Play Night Shift ATC](https://eric-rolph.github.io/night-shift-atc/)** · [Play Storm Rescue](https://eric-rolph.github.io/night-shift-atc/rescue.html), the original rescue game

| Title art | Live Boston Center radar scope |
| --- | --- |
| [![Cover illustration of an air traffic controller watching a passenger plane through the rain](docs/art/night.webp)](https://eric-rolph.github.io/night-shift-atc/) | [![Night Shift ATC radar scope showing Ocean 17 arriving at Boston with flight strip, runway board, and radio log](docs/radar-scope.jpg)](https://eric-rolph.github.io/night-shift-atc/) |

December 1963. A DC-6 is carrying the last holiday travelers home. The trains stopped at noon. By New Year's Eve you'll have to fit departures between arrivals while a plow crosses the runway and a storm drifts over the Gulf of Maine.

## Your first call

1. **Send a route.** Choose **Start watch**. Ocean 17 is already selected. Set **3,000 ft** and press **Direct → BOS**. The clock starts when you send the route.
2. **Clear it to land.** Listen for the final call. The green **Clear to land** key lights up once the aircraft reaches the requested level with eight seconds or less to go. Press it before the aircraft arrives, or it circles back.
3. **Plan a detour.** Choose the next paper strip or select the plane on the scope. Tap turns, then tap the destination. You can also draw the whole route. Plotting slows time to a quarter of normal speed.
4. **Check the runways.** Open the **Runway board** to stop the clock, read the next calls and check closures. Each arrival or departure occupies a runway for five game seconds. Try a speed change and watch the bars move.
5. **Release a departure.** Departures use the runway on release. Set their climb and **Hand off** when the next controller is ready.

Hold a flight and release it later to buy time. Check the fuel clock before making anyone wait.

## Reading the desk

| What you see | What it means |
| --- | --- |
| **ARR** or **DEP** on a strip | Arrival or departure. The colored edge shows the same thing |
| Numbers on a strip | Altitude, seconds until fuel reserve and speed, updated in flight |
| Marks along the selected route | Three seconds of flight apart |
| An X on the scope | A possible close pass. Different levels can keep crossing flights apart |
| Amber bar on the Runway board | A preview of your order |
| Red bar on the Runway board | A conflict or closure |

## Modes

- **Duty roster** covers 52 flights across seven watches. The first two teach arrivals and departures. Later watches introduce conflicting paths, landing order, weather, closures and a New Year's Eve rush. Try them in any order.
- **Free play** generates 5, 8, 12 or 16 flights with three traffic rates and three weather options. Keep the schedule number to practice the same flights. Change the weather to try the same traffic under different conditions.
- **Daily watch** gives every player the same ten calls until midnight UTC.
- **Storm Rescue** keeps the original six rescue scenarios, a separate daily challenge and endless Overtime mode, with its own rules. Draw paths to any open field. Save as many people as you can before fuel runs out.

### Stars and saves

A clean flight avoids close passes, storms and missed clearances.

| Stars | What to do |
| --- | --- |
| One | Pass the watch. Meet both targets when a clean-flight goal is shown |
| Two | Handle every flight and keep at least the handled target number clean |
| Three | Finish every flight cleanly |

Fuel left and clean streaks add points. Career stars raise your rank. Your current ATC watch, best scores, stars and sound settings stay in the browser. Only one active ATC watch is saved at a time.

## Controller keys

The keys are optional. Mouse and touch work too.

| Keys | Action |
| --- | --- |
| `1`–`9` | Select a strip from left to right or top to bottom |
| `A` `S` `D` `F` | Set 3,000, 6,000, 9,000 or 12,000 feet |
| `Z` `C` `V` | Slow, cruise or fast |
| Arrows, `Enter` | Place a turn. Hold `Shift` for finer movement |
| `Backspace` | Undo a turn |
| `Esc` | Clear a draft, or pause if there isn't one |
| `E` | Send the active command |
| `H` | Hold or resume |
| `R` | Rewind up to eight seconds, twice a watch |
| `X` | Cycle 1×, 2× and ½× speed |
| `Space` | Pause |
| `M` | Mute |
| `?` | Open the field manual |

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

Night Shift began as a [rescue game in the SAGE simulator project](https://github.com/eric-rolph/an-fsq7-sage-simulator). This independent edition has a new controller career. The animated scope and coastline are drawn in code. The cover and radio portraits are original AI-generated illustrations.

The four synthesized pilot voices are short performances of original lines and can paraphrase the text log. Routine calls may be skipped during a burst of traffic. [Voice credits](docs/voices/CREDITS.txt) and [font licenses](docs/fonts) ship with the game.

[MIT license](LICENSE)
