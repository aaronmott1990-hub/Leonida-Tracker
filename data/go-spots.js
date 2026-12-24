// SPOILERS: this file names side missions and strangers.
// Hand-made list for the "Somewhere to go" page: where side missions and strangers start, which chapter they need and
// who should go. No story missions. The app keeps all of it hidden until you peek.
//
// Positions come from Open GTA 6 Map (fbritoferreira), CC BY 4.0. Chapters and characters were checked against
// public guides in December 2026 and are written here in our own words.
//
// at     ids of the map spots this starts at (any one of them will do)
// same   ids of other map spots about the same thing: never suggested, but ticking one counts
// x, y   position to use when there is no such spot, or with fixed: true when the spot's own position looks wrong
// r      the start is only known to be somewhere in this radius (map units), so the page draws a circle
// from   first chapter it can be done in; until: last chapter
// who    'jason', 'lucia', 'either', 'both' (together) or 'each' (once as each of them)
// night  true when it only happens at night
// after  key of another entry that has to be ticked first
// hint   what "Peek all" shows
window.LEONIDA_GO_SPOTS = [
  // Chapter 1 onwards
  { key: 'shirley', name: 'Shirley, the neighbour', at: ['random-event-075'], x: 440.1, y: 685.2, from: 1, until: 1, who: 'jason',
    hint: 'She has two odd jobs for you. They are gone once Chapter 1 ends.' },
  { key: 'kenton', name: 'Kenton at Island Dreams', at: ['fence-014'], x: 449.5, y: 690.5, from: 1,
    hint: 'He runs the dive shop and has work out on the water. It opens a little way into Chapter 1.' },
  { key: 'kirk', name: 'Skunk Ape flyer', x: 430.8, y: 633.6, from: 1, who: 'either',
    at: ['side-mission-040', 'side-mission-050', 'side-mission-051', 'side-mission-052', 'easter-egg-140', 'easter-egg-047', 'random-event-469'],
    hint: 'Read the flyer, then call Kirk from your contacts. You meet him at night.' },
  { key: 'flush', name: '"Don\'t flush" poster', x: 428.9, y: 315.3, from: 1, who: 'either',
    at: ['side-mission-046', 'side-mission-047', 'random-event-137', 'random-event-604', 'waink-curiosity-041', 'waink-curiosity-044',
      'waink-curiosity-045', 'waink-curiosity-048', 'waink-curiosity-069', 'waink-curiosity-071', 'waink-curiosity-072', 'easter-egg-037',
      'easter-egg-048', 'easter-egg-059', 'easter-egg-077', 'easter-egg-089', 'easter-egg-090', 'easter-egg-097'],
    hint: 'Scan the poster with WAiNK and answer the text you get. Any one of these posters will do.' },
  { key: 'freddie', name: 'Freddie\'s bunker', at: ['random-event-110'], x: 433, y: 341.7, from: 1, who: 'either',
    hint: 'Move the container to get in, and watch out for mines. The owner gets in touch a few days later.' },
  { key: 'aura', name: 'Scarlet, the aura reader', at: ['random-event-265', 'random-event-633', 'random-event-632'], x: 333.5, y: 300.7, from: 1, who: 'either',
    hint: 'Go on your own and accept a reading. She moves between a few places, so she may not be there.' },
  { key: 'posters', name: 'Wanted posters', at: ['random-event-177'], x: 346.1, y: 477.8,
    hint: 'Look at the two posters by the shop entrance.' },
  { key: 'blowdart', name: 'A box on the beach', at: ['random-event-202'], x: 459.9, y: 226.6, who: 'jason',
    hint: 'Walk up to the wooden box and see what happens.' },
  { key: 'dogs', name: 'Three dogs', at: ['random-event-905'], x: 309.5, y: 404.9,
    hint: 'Follow the dogs.' },
  { key: 'portal', name: 'The radio tower', at: ['vice-city-portal-001', 'easter-egg-081'], x: 429.2, y: 700.4,
    hint: 'Climb to the room near the top, switch the power on and press the button by the TV. It is the first step of a long hunt.' },

  // Chapter 2 onwards
  { key: 'kyle', name: 'Kyle\'s job posting', at: ['side-mission-041'], same: ['random-event-105'], x: 344.2, y: 403.4, from: 2, who: 'either',
    hint: 'Read the posting outside the motel reception, then call Kyle.' },
  { key: 'missing', name: 'Missing Persons poster', at: ['side-mission-042'], x: 345.1, y: 403.9, from: 2, who: 'either',
    hint: 'Look at the poster to add the tip line to your contacts. Three people need finding.' },
  { key: 'missing-1', name: 'Missing person', at: ['random-event-044'], x: 307.7, y: 389.7, from: 2, who: 'either', after: 'missing',
    hint: 'Look for a pink car under another car, and open the trunk.' },
  { key: 'missing-2', name: 'Missing person', at: ['random-event-1132'], x: 319.8, y: 392, from: 2, who: 'either', after: 'missing',
    hint: 'Look inside the blue trailer.' },
  { key: 'missing-3', name: 'Missing person', at: ['random-event-916'], x: 295.1, y: 401.7, from: 2, who: 'either', after: 'missing',
    hint: 'Look for a car that is partly under water.' },
  { key: 'moses', name: 'Moses\' workshop', at: ['fence-007'], x: 310.6, y: 409.4, from: 2,
    hint: 'He pays for particular cars, and there is a gift at the end of his list.' },
  { key: 'bret', name: 'Bret\'s hunting cabin', at: ['fence-010'], same: ['unique-weapon-085'], x: 424.8, y: 281.5, from: 2, who: 'jason',
    hint: 'Go alone. It will not start if Lucia is with you.' },
  { key: 'billy', name: 'Billy at the Mud Club', x: 388, y: 362, r: 13, from: 2,
    hint: 'He is somewhere around the off-road park.' },
  { key: 'dunk', name: 'Dunk\'s trailer', at: ['random-event-965'], same: ['fence-008'], x: 310.8, y: 396.5, from: 2, who: 'both',
    hint: 'Knock when his pickup is parked outside. He can tip you off about places to rob later on.' },
  { key: 'satan', name: 'The house with the open garage', at: ['side-mission-039'], x: 314, y: 375.3, from: 2, night: true,
    hint: 'Come late at night, when the garage is open.' },
  { key: 'ufo', name: 'The abandoned car', at: ['side-mission-043', 'random-event-815', 'random-event-819', 'random-event-016'], x: 331.1, y: 396.3, from: 2,
    hint: 'Look at the car, then follow the trail into the trees.' },
  { key: 'couch', name: 'The woman with a couch', x: 520.8, y: 393.5, from: 2,
    at: ['side-mission-044', 'side-mission-045', 'side-mission-048', 'side-mission-049', 'random-event-120', 'random-event-161', 'random-event-228',
      'random-event-266', 'random-event-335', 'random-event-354', 'random-event-387', 'random-event-455', 'random-event-465', 'random-event-490'],
    hint: 'Offer to help her load it. She may not always be there.' },

  // Chapter 3 onwards
  { key: 'dodos', name: 'Dodos Rising by the freeway', at: ['random-event-187'], x: 441.7, y: 564.3, from: 3, who: 'either',
    hint: 'Talk to the protesters, then wait for a message.' },
  { key: 'dodos-2', name: 'Dodos Rising at the Oceanarium', at: ['strangers-011'], x: 514.5, y: 566.7, from: 3, who: 'either',
    hint: 'Talk to the protesters outside, then wait for a message.' },
  { key: 'russo', name: 'The old man at the memorial', at: ['strangers-012'], x: 500.9, y: 514.4, fixed: true, from: 3,
    hint: 'He is sitting by the memorial. Ask him what really happened.' },
  { key: 'russo-2', name: 'The old man\'s apartment', at: ['easter-egg-149'], x: 475.7, y: 518.9, from: 3, after: 'russo',
    hint: 'Search his room for clues.' },
  { key: 'russo-3', name: 'The first bunker', at: ['easter-egg-151'], x: 516.2, y: 346.2, from: 3, after: 'russo-2',
    hint: 'You need the hatch code from the apartment.' },
  { key: 'russo-4', name: 'The second bunker', at: ['easter-egg-325'], x: 335.1, y: 562.4, from: 3, after: 'russo-3',
    hint: 'You need the code from the first bunker\'s safe.' },
  { key: 'stuntman', name: 'The stuntman', at: ['random-event-091'], x: 561.1, y: 522.9, from: 3, who: 'either',
    hint: 'He is putting on a show in the park and could use a hand.' },
  { key: 'yasmani', name: 'Yasmani', at: ['fence-013'], x: 474.2, y: 509.3, from: 3,
    hint: 'He has several kinds of robbery work. It opens part way through Chapter 3.' },
  { key: 'randy', name: 'Randy', at: ['fence-009'], x: 429.7, y: 485.3, from: 3,
    hint: 'He has a wish list of cars. It opens part way through Chapter 3.' },
  { key: 'tyrone', name: 'Tyrone', at: ['fence-012'], x: 486.7, y: 467.6, from: 3, who: 'jason',
    hint: 'He wants some labs dealt with. It opens part way through Chapter 3.' },
  { key: 'fox', name: 'The man in a fox costume', at: ['random-event-360', 'random-event-336', 'random-event-357', 'random-event-065'], x: 495.3, y: 477, from: 3, night: true,
    hint: 'The police are after him. Offer him a ride.' },
  { key: 'fox-2', name: 'The fox house', at: ['random-event-337'], x: 478.7, y: 595, from: 3, after: 'fox',
    hint: 'There is plenty to pick up inside.' },
  { key: 'yago', name: 'Street race meet', x: 463, y: 525, r: 15, from: 3, who: 'jason',
    hint: 'A text about a street race comes first, part way through Chapter 3. The meet is in Salton.' },
  { key: 'andy', name: 'Andy\'s new house', x: 463, y: 423, r: 10, from: 3, who: 'lucia',
    hint: 'A white single-storey house on the west side of Belville. It opens part way through Chapter 3.' },
  { key: 'capri', name: 'Trouble in Capri', at: ['random-event-319'], x: 295.1, y: 505.7, from: 3,
    hint: 'Get a one or two star wanted level from the local police in the town centre, then give yourself up.' },
  { key: 'buddy', name: 'Check on Kyle', at: ['easter-egg-107'], x: 387.2, y: 386.9, from: 3, who: 'either', after: 'kyle',
    hint: 'He sends you a strange message a good while after his first jobs.' },

  // Chapter 4 onwards
  { key: 'pete', name: 'Pete at the airfield', x: 486.5, y: 375.8, r: 6, from: 4, who: 'jason',
    hint: 'He gets in touch early in Chapter 4, then you meet at the airfield.' },
];
