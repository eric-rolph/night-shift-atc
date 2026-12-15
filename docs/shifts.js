// Fictional night watch. Times are game seconds and each map unit is a screen coordinate.
export const ports = {
  JFK: { x: 154, y: 570, city: 'New York' },
  BOS: { x: 345, y: 405, city: 'Boston' },
  BGR: { x: 455, y: 156, city: 'Bangor' },
  YHZ: { x: 777, y: 235, city: 'Halifax' },
}
const flight = (at, id, x, y, dest, tank, souls, speed = 48, call, reply) => ({
  at,
  id,
  x,
  y,
  dest,
  tank,
  souls,
  speed,
  call,
  reply,
})
const storm = (x, y, r, dx = 0, dy = 0) => ({ x, y, r, dx, dy })
const closure = (port, at, until, reason) => ({ port, at, until, reason })

export const shifts = [
  {
    name: 'First contact',
    time: '21:00',
    goal: 3,
    minHome: 0,
    brief: 'Four flights lost their bearings in the rain. Give them a path home.',
    ending: 'The tower phones. A little girl on Finch 2 wants to know who drew the line in the sky.',
    storms: [storm(615, 264, 85, -0.8, 0.6)],
    flights: [
      flight(
        0,
        'OA17',
        687,
        475,
        'BOS',
        30,
        68,
        51,
        'Boston, this is Ocean 17. Lost our compass. Can you bring us in?',
        'There’s the harbor. We owe you coffee.',
      ),
      flight(
        3,
        'NF42',
        874,
        337,
        'BGR',
        24,
        34,
        46,
        'That storm sits right between us and Bangor. Take us around it.',
      ),
      flight(
        9,
        'FC02',
        126,
        205,
        'JFK',
        18,
        9,
        39,
        'Finch 2. My daughter’s on board. Her first time up.',
        'She slept right through the landing.',
      ),
      flight(
        14,
        'ME09',
        464,
        558,
        'YHZ',
        20,
        3,
        51,
        'Mercy 9. June speaking. I’ll be ferrying patients all night.',
        'One ambulance waiting. One down, Boston.',
      ),
    ],
  },
  {
    name: 'Cross traffic',
    time: '22:15',
    goal: 5,
    minHome: 2,
    brief: 'Opposing flights share a corridor. Keep them apart or lose fuel.',
    ending:
      'The switchboard fills with calls from families. Someone at Halifax sends you the score of the ball game.',
    storms: [storm(335, 228, 78, 0, 1.3), storm(678, 515, 88, -2, -0.6)],
    flights: [
      flight(
        0,
        'TA31',
        897,
        190,
        'JFK',
        25,
        79,
        54,
        'Traffic both ways tonight. Leave some space between us.',
      ),
      flight(1, 'DC24', 103, 598, 'YHZ', 24, 44, 52),
      flight(
        5,
        'ME09',
        719,
        379,
        'BOS',
        14,
        5,
        54,
        'June here. This one can’t wait. Straight to Boston if you can.',
      ),
      flight(10, 'AA72', 182, 410, 'BGR', 18, 95, 43),
      flight(15, 'SK62', 687, 106, 'BOS', 18, 52),
      flight(19, 'PT03', 904, 532, 'YHZ', 17, 7, 35),
    ],
  },
  {
    name: 'The dark runway',
    time: '23:40',
    goal: 6,
    minHome: 2,
    brief: 'Boston loses power. Buy time in the air or divert to a nearby field.',
    ending:
      'Boston is back on the grid. The runway lights came on one at a time, all the way out to the water.',
    storms: [storm(260, 336, 77, 2, -2), storm(627, 302, 98, -1, 1.2)],
    closures: [closure('BOS', 4, 22, 'Runway lights out'), closure('YHZ', 18, 30, 'Sea fog')],
    flights: [
      flight(
        0,
        'SK11',
        832,
        473,
        'BOS',
        27,
        108,
        46,
        'Boston’s lights are blinking. We can circle for a while.',
      ),
      flight(3, 'AF82', 372, 625, 'JFK', 12, 87, 44),
      flight(6, 'ME09', 496, 544, 'BOS', 22, 4, 55, 'Can we wait for the lights? Any open field will do.'),
      flight(10, 'PB33', 178, 182, 'BGR', 17, 20, 35),
      flight(14, 'DC90', 868, 607, 'YHZ', 19, 74),
      flight(18, 'OA59', 776, 118, 'JFK', 23, 55, 54),
      flight(23, 'MT02', 71, 319, 'BOS', 15, 13, 36),
    ],
  },
  {
    name: 'Eye of the storm',
    time: '01:10',
    goal: 7,
    minHome: 3,
    brief: 'Three squalls move over the coast. Aim for where the gap will be.',
    ending:
      'Past midnight, the crew at the weather station put a kettle on. You can hear it whistle over the open line.',
    storms: [storm(448, 311, 104, 6, 0), storm(538, 505, 90, -4.9, -2.2), storm(192, 184, 72, 1.4, 5)],
    flights: [
      flight(0, 'PT84', 875, 483, 'BOS', 18, 17, 46, 'Those clouds are moving. Is there a gap?'),
      flight(2, 'TR71', 374, 600, 'YHZ', 18, 110, 54),
      flight(5, 'ME09', 815, 159, 'BGR', 11, 5, 52, 'We’ve got the last of the blood supply.'),
      flight(9, 'OA30', 81, 229, 'JFK', 17, 32, 42),
      flight(12, 'FC02', 211, 111, 'BOS', 16, 7, 37, 'Finch 2 again. Just the crew this time.'),
      flight(15, 'SK11', 837, 592, 'JFK', 21, 92, 51),
      flight(20, 'NC52', 415, 596, 'BGR', 17, 62),
      flight(22, 'DC74', 86, 369, 'YHZ', 24, 90, 60),
    ],
  },
  {
    name: 'Last train north',
    time: '03:25',
    goal: 8,
    minHome: 4,
    brief: 'An evacuation fills Bangor. Stagger arrivals as the runways ice over.',
    ending:
      'The last bus pulls away from the hangar. A mechanic calls in to report a sunrise somewhere over the Atlantic.',
    storms: [storm(632, 145, 81, -1, 2.8), storm(413, 510, 79, 2, -3), storm(203, 267, 83, 0, 2)],
    closures: [closure('BGR', 12, 19, 'Ice on the strip'), closure('JFK', 24, 29, 'Snow clearance')],
    flights: [
      flight(
        0,
        'NF11',
        185,
        120,
        'BGR',
        14,
        32,
        38,
        'Three of us inbound for Bangor. Give the runway four seconds to clear.',
      ),
      flight(1, 'NF12', 437, 333, 'BGR', 12, 30, 40),
      flight(3, 'NF13', 832, 348, 'BGR', 19, 38, 46),
      flight(6, 'ME09', 682, 390, 'YHZ', 9, 4, 53, 'We’re on fumes. I can see Halifax.'),
      flight(10, 'DC35', 915, 522, 'JFK', 25, 117, 52),
      flight(13, 'OA64', 114, 426, 'BOS', 14, 61),
      flight(17, 'TA83', 295, 157, 'JFK', 19, 42),
      flight(20, 'SK12', 553, 585, 'BOS', 15, 96),
      flight(23, 'PB01', 903, 440, 'BGR', 19, 19, 43),
      flight(26, 'AA51', 134, 102, 'YHZ', 17, 133, 57),
    ],
  },
  {
    name: 'Before the dawn',
    time: '05:30',
    goal: 10,
    minHome: 5,
    brief: 'The final wave. Bring June and the last crews home before sunrise.',
    ending: 'The sun comes up over the harbor. For the first time all night the frequency goes quiet.',
    storms: [
      storm(168, 371, 95, 5, -3),
      storm(576, 368, 104, -2.5, 3),
      storm(744, 550, 80, -1, -4.6),
      storm(639, 105, 76, 1, 2.5),
    ],
    closures: [closure('BOS', 9, 19, 'Crosswind'), closure('YHZ', 23, 35, 'Low visibility')],
    flights: [
      flight(0, 'PT03', 874, 324, 'JFK', 21, 18, 51, 'Eleven more behind me. Let’s get everyone home.'),
      flight(
        1,
        'OA17',
        358,
        135,
        'BOS',
        14,
        69,
        49,
        'Ocean 17 back on the line. We still owe you that coffee.',
      ),
      flight(3, 'AA74', 208, 481, 'YHZ', 20, 96, 58),
      flight(7, 'ME41', 835, 119, 'BGR', 13, 3, 49),
      flight(9, 'SK20', 630, 614, 'BOS', 16, 81),
      flight(12, 'TA96', 948, 463, 'YHZ', 12, 104, 46),
      flight(14, 'AF66', 106, 146, 'JFK', 15, 57, 45),
      flight(17, 'NF89', 393, 613, 'BGR', 16, 79),
      flight(20, 'DC18', 194, 418, 'BOS', 12, 52, 40),
      flight(23, 'OA33', 529, 270, 'YHZ', 16, 62),
      flight(
        27,
        'FC02',
        887,
        615,
        'JFK',
        22,
        6,
        51,
        'My little girl wants to be the voice on the radio when she grows up.',
      ),
      flight(
        31,
        'ME09',
        915,
        311,
        'BOS',
        16,
        2,
        54,
        'June here. Last run. Take me home, Boston.',
        'I see the sunrise. Wish you could see it from up here.',
      ),
    ],
  },
]

// The same UTC date always deals the same flights, including their fuel and weather.
export function daily(date = new Date().toISOString().slice(0, 10)) {
  let seed = Number(date.replaceAll('-', ''))
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (arr) => arr[Math.floor(next() * arr.length)]
  const entries = [
    [88, 215],
    [130, 96],
    [910, 356],
    [890, 578],
    [529, 610],
    [316, 105],
    [802, 104],
    [64, 444],
  ]
  const flights = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = pick(entries)
    const dest = pick(Object.keys(ports).filter((k) => Math.hypot(x - ports[k].x, y - ports[k].y) > 315))
    const speed = 42 + Math.floor(next() * 16)
    const tank = Math.ceil(Math.hypot(x - ports[dest].x, y - ports[dest].y) / speed + 5 + next() * 5)
    return flight(
      i * 3,
      pick(['OA', 'PT', 'SK', 'TR', 'AA', 'AF', 'FC']) + (20 + i),
      x,
      y,
      dest,
      tank,
      12 + Math.floor(next() * 105),
      speed,
    )
  })
  const dir = next() < 0.5 ? -1 : 1
  return {
    date,
    name: 'Daily challenge',
    time: '00:00',
    goal: 10,
    minHome: 4,
    flights,
    brief: 'One forecast worldwide. The flight plan changes at midnight UTC.',
    ending: 'Your watch is over. A new set of calls comes in at midnight UTC.',
    storms: [
      storm(510, 335, 82 + next() * 31, 3 * dir, 1),
      storm(240, 215, 78, 0, next() * 4),
      storm(719, 521, 93, -next() * 3, -3),
    ],
    closures: [closure(pick(Object.keys(ports)), 11, 24, 'Storm damage')],
  }
}

// Overtime is a run of short watches. Only one bonus can be carried into
// the next wave, and the crew's loss allowance lasts for the entire run.
export const bonuses = {
  fuel: ['Reserve tanks', '4 extra seconds of fuel per flight'],
  field: ['Ground crews', 'Runways clear in 1 second'],
  risk: ['Double stakes', 'Double clean landing points, no rewind'],
}

export function overtime(last = null, bonus = null, seed = Math.floor(Math.random() * 1e8)) {
  const wave = (last?.wave || 0) + 1
  const count = Math.min(12, 5 + wave)
  const losses = last?.losses || 0
  const board = daily(String(seed))
  const flights = board.flights.slice(0, count).map((f, i) => ({
    ...f,
    at: i * Math.max(1.8, 4.4 - 0.33 * wave),
    tank: f.tank + (bonus === 'fuel' ? 4 : 0),
  }))
  return {
    wave,
    losses,
    bonus,
    seed,
    flights,
    goal: count - (2 - losses),
    minHome: Math.ceil(count / 3),
    bank: last?.bank || 0,
    people: last?.people || 0,
    time: '00:00',
    name: 'Overtime',
    storms: board.storms.slice(0, wave === 1 ? 2 : 3),
    closures: wave > 2 ? board.closures : [],
    brief: 'Three lost flights end the run. Reach the requested-field target every wave.',
  }
}
