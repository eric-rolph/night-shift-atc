import { ports } from './shifts.js'

// Game speeds in knots. One second covers knots / 10 units on the scope.
const fleet = {
  'DC-3': 180,
  'CV-440': 220,
  'DC-6': 235,
  'L-1049': 265,
  'L-188': 320,
  B707: 400,
  'DC-8': 415,
}

function duration(x, y, dest, type) {
  const field = ports[dest]
  return Math.hypot(x - field.x, y - field.y) / (fleet[type] / 10)
}

function arrival(at, id, x, y, dest, alt, type, souls, call, reply) {
  const tank = Math.ceil(duration(x, y, dest, type)) + 22
  return { at, id, x, y, dest, tank, souls, type, knots: fleet[type], alt, required: 3000, call, reply }
}

function departure(at, id, originCode, dest, required, type, souls, call, reply) {
  const { x, y } = ports[originCode]
  return { ...arrival(at, id, x, y, dest, 0, type, souls, call, reply), originCode, required }
}

export const roster = [
  {
    atc: true,
    id: 'first-snow',
    name: 'First snow',
    date: '1963-12-26',
    time: '21:00',
    brief: 'The trains stopped at noon. Four crews are bringing the last holiday travelers home.',
    lesson: 'Bring arrivals to 3,000 ft, then clear them within eight seconds of the field.',
    ending: 'A taxi driver calls the tower. He wants to know who sent him all those fares.',
    goal: 3,
    storms: [],
    closures: [],
    flights: [
      arrival(
        0,
        'OA17',
        687,
        475,
        'BOS',
        6000,
        'DC-6',
        68,
        'Boston, Ocean 17. June here. First snow of the year for my copilot.',
        'There’s the harbor. We owe you coffee.',
      ),
      arrival(
        12,
        'FN02',
        112,
        231,
        'JFK',
        6000,
        'CV-440',
        35,
        'Finch 2 for New York. A boy in row three is counting bridges.',
        'He got to seven before he fell asleep.',
      ),
      arrival(
        23,
        'MB46',
        865,
        310,
        'BGR',
        9000,
        'L-1049',
        71,
        'Maine Bell 46. Taking a whole hockey team back to Bangor.',
        'Wheels down. The sticks get a bus of their own.',
      ),
      arrival(
        34,
        'GW03',
        895,
        534,
        'YHZ',
        6000,
        'DC-3',
        17,
        'Gull Wing 3. Halifax, please. We’ve been up since dawn.',
        'The night crew brought out a pot of tea.',
      ),
    ],
  },
  {
    atc: true,
    id: 'outbound-mail',
    name: 'Outbound mail',
    date: '1963-12-27',
    time: '12:15',
    brief: 'Three days of delayed letters are going north. Work the outbound mail between passenger flights.',
    lesson: 'Release departures from their home field and climb to the requested handoff altitude.',
    ending: 'The Halifax postmaster sends a telegram. The bags are already on the island ferry.',
    goal: 4,
    storms: [],
    closures: [],
    flights: [
      departure(
        0,
        'PM11',
        'BOS',
        'YHZ',
        9000,
        'DC-6',
        5,
        'Parcel Mail 11 ready at Boston. Sixty sacks of letters for Halifax.',
        'Halifax has us. The parcels stayed put.',
      ),
      arrival(
        10,
        'HW31',
        100,
        137,
        'BOS',
        9000,
        'CV-440',
        39,
        'Hearth 31. We can pick out Boston through the breaks.',
        'At the gate. They’ve swept the steps for us.',
      ),
      departure(
        19,
        'PM14',
        'JFK',
        'BGR',
        12000,
        'L-1049',
        6,
        'Parcel Mail 14. We’ve got a piano in the hold. Just the one.',
        'Bangor took the call. Piano still in tune, we think.',
      ),
      arrival(
        28,
        'FN08',
        872,
        188,
        'BGR',
        9000,
        'DC-6',
        55,
        'Finch 8 inbound. A school choir is rehearsing all the way to Bangor.',
        'They got through the last verse on the ground.',
      ),
      departure(
        38,
        'PM20',
        'YHZ',
        'BOS',
        9000,
        'CV-440',
        4,
        'Parcel Mail 20 at Halifax. Returning the empty bags to Boston.',
        'Boston has the flight. Good day, Center.',
      ),
    ],
  },
  {
    atc: true,
    id: 'two-way-street',
    minClean: 5,
    name: 'Two-way street',
    date: '1963-12-28',
    time: '16:45',
    brief:
      'The matinee crowd is flying both ways down the coast. Two crews have asked for the same stretch of sky.',
    lesson: 'Leave one flight high until the other has passed beneath it.',
    ending:
      'A passenger on Finch 2 saw another cabin lit up below, close enough to imagine the people inside.',
    goal: 5,
    storms: [],
    closures: [],
    flights: [
      // These opposing routes meet just east of Boston if both descend straight away.
      arrival(
        0,
        'OA41',
        870,
        187,
        'JFK',
        9000,
        'B707',
        102,
        'Ocean 41 heading for New York. We can stay high if you need it.',
        'Lights of Manhattan straight ahead. Much obliged.',
      ),
      arrival(
        7,
        'FN02',
        98,
        600,
        'YHZ',
        9000,
        'DC-8',
        116,
        'Finch 2 for Halifax. Do you have room for us under Ocean?',
        'We could see their cabin windows.',
      ),
      departure(
        15,
        'PM23',
        'BGR',
        'JFK',
        9000,
        'L-1049',
        6,
        'Parcel Mail 23. Last collection from Bangor, ready south.',
        'New York has us. See you on the way back.',
      ),
      arrival(
        23,
        'GW64',
        827,
        534,
        'BOS',
        6000,
        'L-1049',
        63,
        'Gull Wing 64. We’ve got a touring company due in Boston.',
        'They’ll just make curtain.',
      ),
      departure(
        31,
        'OA18',
        'BOS',
        'YHZ',
        12000,
        'DC-6',
        51,
        'Ocean 18 off the blocks at Boston. Requesting twelve for the crossing.',
        'All yours, Halifax.',
      ),
      arrival(
        39,
        'HW06',
        92,
        307,
        'BGR',
        6000,
        'CV-440',
        26,
        'Hearth 6 inbound for Bangor. A lovely sunset off our left wing.',
        'Just saw the last of the sun.',
      ),
    ],
  },
  {
    atc: true,
    id: 'last-bus',
    minClean: 4,
    name: 'The last bus',
    date: '1963-12-29',
    time: '19:30',
    brief: 'A coach waits at Boston for two planeloads of skiers. The faster flight is catching the first.',
    lesson: 'Slow the second arrival or speed up the first to leave five seconds between landings.',
    ending: 'The driver calls to say he found space for every pair of skis but had to sit on his own lunch.',
    goal: 6,
    storms: [],
    closures: [],
    flights: [
      arrival(
        0,
        'HW14',
        755,
        570,
        'BOS',
        9000,
        'CV-440',
        43,
        'Hearth 14 at cruise. The ski club took every seat.',
        'There’s the coach. We’ll keep it here for Finch.',
      ),
      arrival(
        7,
        'FN51',
        82,
        110,
        'BOS',
        12000,
        'DC-6',
        61,
        'Finch 51. We can slow for Hearth if you like.',
        'Parked beside Hearth. They saved us the back seat.',
      ),
      departure(
        14,
        'PM17',
        'JFK',
        'YHZ',
        12000,
        'L-188',
        5,
        'Parcel Mail 17. We’ll take the long hop to Halifax.',
        'We’re with the next desk now.',
      ),
      arrival(
        22,
        'OA52',
        913,
        325,
        'BGR',
        9000,
        'L-1049',
        69,
        'Ocean 52. First officer’s first trip into Bangor.',
        'A neat landing. I’ll have him do the next one.',
      ),
      arrival(
        29,
        'MB08',
        86,
        356,
        'BGR',
        6000,
        'L-188',
        42,
        'Maine Bell 8. Let us know where we fit behind Ocean.',
        'Bangor looks good tonight.',
      ),
      departure(
        36,
        'GW28',
        'BOS',
        'YHZ',
        9000,
        'DC-6',
        49,
        'Gull Wing 28. We’re loaded and ready at Boston.',
        'Next sector has us. Save a cup for the return.',
      ),
      arrival(
        44,
        'HW09',
        478,
        605,
        'JFK',
        6000,
        'CV-440',
        31,
        'Hearth 9 for New York. We have the coast in sight.',
        'One more night in the city. Good night, Center.',
      ),
    ],
  },
  {
    atc: true,
    id: 'squall-line',
    minClean: 5,
    name: 'Squall line',
    date: '1963-12-30',
    time: '08:45',
    brief: 'A band of snow is moving across the Gulf of Maine. Crews are asking for room to go around.',
    lesson: 'Plot a turn past the moving storm before sending the flight to its field.',
    ending: 'The morning sun finds a gap in the snow. For a few minutes every desk has a shadow.',
    goal: 6,
    storms: [{ x: 593, y: 325, r: 83, dx: -0.9, dy: 0.85 }],
    closures: [],
    flights: [
      arrival(
        0,
        'OA17',
        884,
        264,
        'BOS',
        9000,
        'L-188',
        72,
        'Ocean 17. June here. How about a turn north of that snow?',
        'Boston in sight. The coffee’s still on me.',
      ),
      departure(
        7,
        'MB03',
        'BGR',
        'JFK',
        9000,
        'L-1049',
        67,
        'Maine Bell 3. The plow just waved us through at Bangor.',
        'Leaving you for New York.',
      ),
      arrival(
        13,
        'FN22',
        382,
        596,
        'YHZ',
        12000,
        'L-1049',
        81,
        'Finch 22. We like the look of the water south of the snow.',
        'Halifax clear. Salt air at last.',
      ),
      arrival(
        20,
        'HW27',
        90,
        148,
        'BOS',
        6000,
        'CV-440',
        28,
        'Hearth 27. Coming in from the west for Boston.',
        'No snow on this side of town.',
      ),
      departure(
        26,
        'PM04',
        'YHZ',
        'JFK',
        12000,
        'L-188',
        4,
        'Parcel Mail 4. Halifax to New York with the morning papers.',
        'They’ve got us. Hope the news is good.',
      ),
      arrival(
        33,
        'GW18',
        901,
        512,
        'BGR',
        9000,
        'L-188',
        66,
        'Gull Wing 18. Looking for the clear side of that cloud.',
        'Out of the gray and into Bangor.',
      ),
      arrival(
        39,
        'MB16',
        343,
        112,
        'JFK',
        9000,
        'DC-6',
        56,
        'Maine Bell 16. Bound for New York with a wedding party.',
        'One guest short. He took the train.',
      ),
      arrival(
        46,
        'OA23',
        691,
        607,
        'BOS',
        6000,
        'DC-6',
        49,
        'Ocean 23. Request Boston before the snow moves in.',
        'Dry pavement under the wheels.',
      ),
    ],
  },
  {
    atc: true,
    id: 'plow-crew',
    minClean: 6,
    name: 'The plow crew',
    date: '1963-12-30',
    time: '18:15',
    brief:
      'Boston and Halifax are taking turns clearing snow. Every minute the plows need is a minute the crews have to find.',
    lesson: 'Hold a flight clear of the field and resume its approach in time for reopening.',
    ending:
      'The plow foreman comes upstairs to borrow a chair. He falls asleep in it before the kettle boils.',
    goal: 8,
    storms: [{ x: 338, y: 228, r: 66, dx: -0.95, dy: 0.5 }],
    closures: [
      { port: 'BOS', at: 5, until: 23, reason: 'Snowplow on the runway' },
      { port: 'YHZ', at: 34, until: 50, reason: 'Ice on the pavement' },
    ],
    flights: [
      arrival(
        0,
        'FN19',
        803,
        488,
        'BOS',
        9000,
        'L-1049',
        76,
        'Finch 19 for Boston. We can give the plows a little time.',
        'The plow driver flashed his lights at us.',
      ),
      departure(
        6,
        'GW61',
        'YHZ',
        'JFK',
        12000,
        'L-188',
        73,
        'Gull Wing 61 at Halifax. Off for New York when you’re ready.',
        'Next desk has us. Good luck with the ice.',
      ),
      arrival(
        12,
        'MB50',
        893,
        157,
        'BGR',
        9000,
        'DC-6',
        56,
        'Maine Bell 50. Bangor reports clear pavement.',
        'They were right. No ice at all.',
      ),
      arrival(
        18,
        'HW33',
        73,
        359,
        'BOS',
        6000,
        'DC-3',
        21,
        'Hearth 33. We’ve been watching two plows through the clouds.',
        'One very tidy runway.',
      ),
      arrival(
        24,
        'OA10',
        431,
        590,
        'YHZ',
        12000,
        'L-1049',
        65,
        'Ocean 10. Halifax says they may need a few more minutes.',
        'On the ground. Cold enough for skates.',
      ),
      departure(
        30,
        'PM21',
        'BGR',
        'JFK',
        9000,
        'L-1049',
        5,
        'Parcel Mail 21. One last pallet of greeting cards.',
        'New York has us. Every one marked urgent.',
      ),
      arrival(
        36,
        'GW13',
        911,
        552,
        'YHZ',
        6000,
        'DC-3',
        16,
        'Gull Wing 13. We can come in behind Ocean.',
        'Halifax crew is waving us in.',
      ),
      departure(
        42,
        'FN29',
        'BOS',
        'YHZ',
        12000,
        'DC-6',
        41,
        'Finch 29. The cabin is warm and we’re ready for Halifax.',
        'Leaving your frequency. Good evening.',
      ),
      arrival(
        48,
        'HW15',
        113,
        197,
        'JFK',
        6000,
        'CV-440',
        31,
        'Hearth 15 inbound for New York with the relief crew.',
        'Our replacements are already on the stairs.',
      ),
      arrival(
        54,
        'MB42',
        746,
        102,
        'BOS',
        9000,
        'L-1049',
        60,
        'Maine Bell 42. Let’s get these folks home to Boston.',
        'The last passenger just gave the crew a box of fudge.',
      ),
    ],
  },
  {
    atc: true,
    id: 'midnight',
    minClean: 7,
    name: 'Before midnight',
    date: '1963-12-31',
    time: '23:59',
    brief: 'The New Year rush fills the board. June drew the last run home and has a promise to keep.',
    lesson: 'Fit departures between arrivals and check the moving weather before releasing each one.',
    ending: 'At twelve the phone rings. June is downstairs with two paper cups and a fresh pot of coffee.',
    goal: 10,
    storms: [
      { x: 592, y: 318, r: 79, dx: -0.72, dy: 0.92 },
      { x: 224, y: 241, r: 66, dx: 0.8, dy: 0.52 },
    ],
    closures: [
      { port: 'BGR', at: 16, until: 32, reason: 'Snow clearance' },
      { port: 'BOS', at: 39, until: 54, reason: 'Runway inspection' },
    ],
    flights: [
      departure(
        0,
        'PM31',
        'JFK',
        'YHZ',
        12000,
        'L-188',
        5,
        'Parcel Mail 31. Last bag of 1963 on board.',
        'Halifax has us. Here’s to shorter lines next year.',
      ),
      arrival(
        5,
        'FN02',
        875,
        184,
        'JFK',
        12000,
        'DC-8',
        113,
        'Finch 2. Our little bridge counter is back for the return trip.',
        'He counted eight this time.',
      ),
      arrival(
        10,
        'MB91',
        146,
        136,
        'BGR',
        6000,
        'DC-3',
        18,
        'Maine Bell 91. Is Bangor going to be ready for us?',
        'They left a light on.',
      ),
      departure(
        15,
        'HW06',
        'BOS',
        'YHZ',
        9000,
        'DC-6',
        61,
        'Hearth 6 at Boston. We can climb above the other traffic.',
        'Next desk has the flight. Happy New Year.',
      ),
      arrival(
        20,
        'GW44',
        101,
        474,
        'BOS',
        6000,
        'DC-3',
        23,
        'Gull Wing 44. Half the cabin is asleep already.',
        'Parked. Time to wake them up.',
      ),
      arrival(
        25,
        'OA71',
        886,
        340,
        'BGR',
        9000,
        'L-1049',
        78,
        'Ocean 71 calling for Bangor. We’ve got the coast on our left.',
        'We made it. The terminal clock is fast.',
      ),
      departure(
        30,
        'PM12',
        'YHZ',
        'JFK',
        12000,
        'B707',
        7,
        'Parcel Mail 12 at Halifax. We’re taking the empty sacks home.',
        'Signing off for the year.',
      ),
      arrival(
        35,
        'HW47',
        650,
        583,
        'BOS',
        9000,
        'CV-440',
        38,
        'Hearth 47. We can stretch the trip for the inspection crew.',
        'The stairs are down. They’ve hung a wreath on the door.',
      ),
      departure(
        40,
        'FN37',
        'BGR',
        'JFK',
        12000,
        'L-1049',
        80,
        'Finch 37 at Bangor. Ready south with the last of the band.',
        'New York has us. The drummer just started a countdown.',
      ),
      arrival(
        45,
        'GW12',
        900,
        603,
        'YHZ',
        6000,
        'CV-440',
        34,
        'Gull Wing 12. Any chance of Halifax before the hour?',
        'Halifax in sight. There’s music from the gate.',
      ),
      arrival(
        50,
        'MB07',
        78,
        99,
        'BGR',
        9000,
        'DC-6',
        53,
        'Maine Bell 7. Bringing the overnight mechanics back to Bangor.',
        'Their shift starts in minutes.',
      ),
      arrival(
        55,
        'OA17',
        870,
        446,
        'BOS',
        12000,
        'L-188',
        69,
        'Boston, Ocean 17. June again. How do you take your coffee?',
        'Meet me downstairs. I’ve got the cups.',
      ),
    ],
  },
]

// A deal uses only its seed and the selected rules. UTC date keys keep the
// daily board identical for players on opposite sides of midnight.
function randomFor(seed) {
  let state = 2166136261
  for (const ch of String(seed)) state = Math.imul(state ^ ch.charCodeAt(0), 16777619)
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

const entries = [
  [86, 112],
  [76, 323],
  [295, 105],
  [545, 100],
  [832, 124],
  [889, 352],
  [903, 564],
  [672, 588],
  [479, 602],
  [302, 571],
]
const carriers = {
  OA: 'Ocean',
  FN: 'Finch',
  MB: 'Maine Bell',
  HW: 'Hearth',
  GW: 'Gull Wing',
  PM: 'Parcel Mail',
}
const cabins = { 'DC-3': 24, 'CV-440': 44, 'DC-6': 67, 'L-1049': 80, 'L-188': 88, B707: 123, 'DC-8': 119 }

// Sample from viable journeys instead of retrying arbitrary coordinates.
// Outbound crews need time to climb and request a handoff before the boundary.
const journeys = []
for (const dest of Object.keys(ports)) {
  const fields = Object.entries(ports)
    .filter(([code]) => code !== dest)
    .map(([code, p]) => [p.x, p.y, code])
  for (const [x, y, origin] of [...entries, ...fields]) {
    for (const type of Object.keys(fleet)) {
      const seconds = duration(x, y, dest, type)
      if (seconds >= (origin ? 15 : 13) && seconds <= 22) {
        journeys.push({ x, y, origin, dest, type, seconds })
      }
    }
  }
}

function deal(seed, count, spacing, weather) {
  const random = randomFor(seed)
  const pick = (list) => list[Math.floor(random() * list.length)]
  const flights = [],
    closures = []
  const span = spacing * (count - 1) + 30
  // Deal weather separately so a player can rehearse the same traffic in clear skies.
  const climate = randomFor('weather:' + seed)
  const storms = weather
    ? [
        {
          x: 561 + Math.floor(40 * climate()),
          y: 285 + Math.floor(70 * climate()),
          r: 66 + Math.floor(17 * climate()),
          dx: (climate() < 0.5 ? -50 : 45) / span,
          dy: 80 / span,
        },
      ]
    : []
  const firstNumber = Math.floor(random() * 100)
  const plow = Math.floor(count / 2)
  let lastCarrier
  for (let i = 0; i < count; i++) {
    const at = i * spacing
    const outbound = i % 3 === 1 && i !== plow
    const pool = journeys.filter(
      (j) =>
        Boolean(j.origin) === outbound && (!j.origin || !flights[plow] || j.origin !== flights[plow].dest),
    )
    const recent = flights.slice(-2)
    const varied = pool.filter(
      (j) =>
        !recent.some(
          (f) => (j.x === f.x && j.y === f.y) || f.dest === j.dest || (j.origin && j.origin === f.dest),
        ),
    )
    const { x, y, origin, dest, type, seconds } = pick(varied.length ? varied : pool)
    const prefix = pick(Object.keys(carriers).filter((c) => c !== lastCarrier))
    lastCarrier = prefix
    const num = (firstNumber + i * 37) % 100
    const id = prefix + String(num).padStart(2, '0')
    const mail = prefix === 'PM'
    const souls = mail ? pick([4, 5, 6]) : Math.round((0.48 + 0.5 * random()) * cabins[type])
    const city = ports[dest].city
    const sign = carriers[prefix] + ' ' + num
    const call =
      sign +
      (outbound
        ? ', ready at ' + ports[origin].city + ' for ' + city + '.'
        : pick([', calling for ', ', inbound for ', ', good evening. Requesting ']) + city + '.')
    const reply = outbound
      ? pick([
          city + ' has us. Good night.',
          'With the next desk. Thanks, Boston.',
          'Changing over. Smooth ride.',
        ])
      : mail
        ? 'On the ground. The mail truck is waiting.'
        : pick([
            'At the gate. Thanks for the help.',
            'Welcome to ' + city + ', all ' + souls + ' of us.',
            'Parked beside the terminal.',
            'The lights look good from here.',
          ])
    flights.push(
      outbound
        ? departure(at, id, origin, dest, pick([9000, 12000]), type, souls, call, reply)
        : arrival(at, id, x, y, dest, pick([6000, 9000, 12000]), type, souls, call, reply),
    )
    if (weather === 2 && i === plow) {
      const due = at + Math.round(seconds)
      closures.push({ port: dest, at: due - 6, until: due + 6, reason: 'Snowplow crossing' })
    }
  }
  return { flights, storms, closures }
}

export function charter({ seed = 1, count = 8, spacing = 10, weather = 1 } = {}) {
  const options = { seed, count, spacing, weather }
  return {
    atc: true,
    id: ['charter', seed, count, spacing, weather].join('-'),
    name: 'Free play',
    time: '20:00',
    ...options,
    brief: count + ' flights are on the board. The first crew is waiting for you.',
    lesson: 'Use the gaps between arrivals to release departures.',
    ending: 'The relief crew signs in. You leave a clean desk and a warm chair.',
    goal: Math.ceil(count * 0.8),
    ...deal(seed, count, spacing, weather),
  }
}

export function dailyWatch(date = new Date()) {
  const day = new Date(date).toISOString().slice(0, 10)
  return {
    ...charter({ seed: day, count: 10, spacing: 7, weather: 2 }),
    id: 'daily-' + day,
    date: day,
    name: 'Daily watch',
    time: '22:30',
    brief: 'The same ten flights are on every desk today. A new watch starts at midnight UTC.',
    lesson: 'Watch the runway clock as the snowplow makes its crossing.',
    ending: 'The teletype stops. Tomorrow’s schedule is still a blank sheet.',
  }
}
