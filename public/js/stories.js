// Ready-made mysteries and floor lines. The game is fully playable with these alone.
// [job, truth, decoy, decoy, hint(4 words), hint(5), hint(6), mother-in-law, boss, client]
const S = [
  ['a website for a bakery', 'A list of who owes me money', 'A guest list for Sunday lunch', 'The phone numbers of my cousins', 'It fits on paper', 'There are names on it', 'Everyone on it is very nervous', 'A family tree of debtors, with gold leaf', 'A scalable fiscal liability matrix for equity recovery', 'A 3D blueprint of a bakery that smells like Tuesday'],
  ['a logo', 'A label for my pickle jar', 'A sticker for my umbrella', 'A name tag for my cat', 'It is very small', 'You stick it on something', 'It stops people eating my mangoes', 'A royal crest for the pickle dynasty', 'An ambient brand identity for fermented assets', 'A spinning hologram logo that tastes of nostalgia'],
  ['a wedding video', 'A photo where my eyes are open', 'A photo of the new curtains', 'A picture of my rose plant', 'It is one picture', 'You can frame and hang', 'I blinked in all the others', 'A twelve hour film of every aunty crying', 'A content pipeline optimised for ocular engagement', 'A drone documentary about eyelids, with sequel'],
  ['an app for dogs', 'Remind me to water my plant', 'Remind me to call my sister', 'Remind me to take my medicine', 'It happens each week', 'It is a small reminder', 'Something green goes brown without it', 'A grand irrigation festival every single Friday', 'An agile hydration sprint for botanical stakeholders', 'A dog that barks only when leaves feel thirsty'],
  ['a birthday poster', 'Tell me when the milk boils', 'Tell me when the bus arrives', 'Tell me when rain starts', 'You only watch it', 'It happens in a moment', 'Look away and the stove suffers', 'A ceremony to honour the sacred dairy', 'Real time observability for liquid overflow events', 'A live stream of milk with dramatic music'],
  ['a school project', 'Fix the leg of my chair', 'Fix the handle of my bag', 'Fix the strap of my sandal', 'It is slightly broken', 'You can fix it today', 'I wobble every time I sit', 'A golden throne with seating for thirty', 'A four pillar stability framework for leadership seating', 'A levitating chair that needs no legs'],
  ['a restaurant menu', 'Write my dal recipe on one page', 'Write my neighbour a thank you', 'Write the grocery list for Monday', 'It is on paper', 'You would read it twice', 'It tells you how much salt', 'A forty volume cookbook with family portraits', 'A legume monetisation playbook for Q3', 'A lentil metaverse where salt is a subscription'],
  ['a gym app', 'Find my other reading glasses', 'Find the remote for the fan', 'Find my key to the cupboard', 'It has gone missing', 'It is somewhere at home', 'Without it the newspaper is blur', 'A temple search party with sweets afterwards', 'A visibility roadmap for legacy optical hardware', 'Augmented reality spectacles that find other spectacles'],
  ['a travel blog', 'Bring back my steel lunch box', 'Bring back my blue dupatta', 'Bring back the borrowed ladder', 'Someone else has it', 'It left and never returned', 'It went full of sweets, came not', 'A diplomatic delegation with return gifts', 'An asset recovery initiative for tiffin infrastructure', 'A global tracking network for emotionally attached boxes'],
  ['a fitness video', 'Cut my toenails before the function', 'Cut mangoes before the guests arrive', 'Cut the thread on my blouse', 'You need something sharp', 'It takes about five minutes', 'My new sandals will show them', 'A bridal spa weekend for both feet', 'A lean grooming operation for lower extremities', 'A robot pedicurist with a loyalty card'],
  ['an online shop', 'Return the neighbour her bowl with something', 'Give the watchman his Sunday tea', 'Send the tailor my old blouse', 'It goes next door', 'It should not go empty', 'She sent it over with halwa inside', 'A seven course exchange treaty between families', 'A reciprocal value proposition for community vessels', 'An app where bowls rate each other'],
  ['a podcast', 'Listen to my story till the end', 'Sit with me during the serial', 'Taste the soup and say something', 'It costs no money', 'You only need some patience', 'Do not look at your phone once', 'A storytelling marathon with mandatory attendance', 'A synergistic listening framework with stakeholder alignment', 'A twelve part audio series narrated by whales'],
  ['a business card', 'Write my name on my tiffin lid', 'Write the date on the jam jar', 'Write our address on the parcel', 'You need a marker', 'It is only a few letters', 'Someone at school keeps taking it', 'An engraved silver plaque with our crest', 'A personal ownership layer for food containers', 'Biometric lids that scream at strangers'],
  ['a music video', 'Turn down the television a little', 'Close the window near my bed', 'Switch off the porch light', 'It takes one second', 'You do it with one finger', 'Your grandfather has started shouting back', 'A family silence vow with a priest', 'A decibel governance policy across living verticals', 'A concert where nobody is allowed to play'],
  ['a tutorial', 'Thread this needle for me', 'Open this very tight jar', 'Read me this medicine label', 'My hands find it hard', 'Your eyes are better than mine', 'I have been licking thread for an hour', 'A tailoring institute named after our ancestors', 'A precision filament onboarding experience', 'A self driving needle with cloud backup'],
  ['a newsletter', 'Tell your mother I am not angry', 'Tell your uncle to eat lunch', 'Tell the milkman no milk tomorrow', 'It is a message', 'You say it in person', 'I shouted at her about the spoons', 'A peace summit with flowers and relatives', 'A conflict resolution memo with action items', 'A skywriting campaign that only your mother can see'],
  ['a game', 'Play one game of ludo with me', 'Walk with me to the gate', 'Peel oranges with me in the sun', 'It needs two people', 'It can wait till evening', 'You promised in the summer and vanished', 'A championship with trophies and all in laws', 'A quarterly bonding offsite with dice based metrics', 'A massively multiplayer ludo on the blockchain'],
  ['a shop banner', 'Write stop ringing our bell at noon', 'Write wet floor near the tap', 'Write beware of the old cat', 'It is a small sign', 'It hangs where people can read', 'My afternoon nap keeps getting destroyed', 'A marble archway declaring our nap heritage', 'A doorstep engagement deflection strategy', 'A neon billboard that is also a doorbell'],
  ['a chatbot', 'Phone me when you reach home', 'Phone the gas man about the cylinder', 'Phone your aunt for her birthday', 'You use your phone', 'It takes under one minute', 'I stay awake until I hear it', 'A live arrival broadcast to the whole family', 'A last mile arrival confirmation dashboard', 'An assistant that pretends to be you arriving'],
  ['a presentation', 'Move my bed away from the fan', 'Move the plant into some shade', 'Move the chair near the window', 'Something needs moving', 'You push it a little', 'Every night my nose feels like ice', 'A new wing of the house facing east', 'A thermal relocation roadmap with change management', 'A bed that orbits the room politely'],
];

const toStory = (a) => ({ job: a[0], truth: a[1], decoys: [a[2], a[3]], hints: [a[4], a[5], a[6]], mil: a[7], boss: a[8], client: a[9], spare: true });
export const STORIES = S.map(toStory);
export const JOBS = S.map((a) => a[0]);

export function spareStory(job) {
  const match = STORIES.find((s) => s.job === job);
  const s = match || STORIES[Math.floor(Math.random() * STORIES.length)];
  return { ...s, job: job || s.job };
}

export const FLOOR_LINES = {
  client: {
    openings: ['My favourite person!', 'Love it! Love it so much!', 'You are still here? Amazing.'],
    changes: ['Make the logo warmer', 'Can the bread smile?', 'Add a tiny hat', 'More pop, less pop', 'Can it feel Friday?', 'Bigger, but cosier', 'Add my cousin somewhere', 'Make blue less blue', 'One more final version', 'Can it sparkle politely?'],
    lines: { spin: 'Can it rotate forever?', hats: 'Everyone needs a hat!', lights_off: 'Make it more moody', ice: 'Make it super smooth', big: 'Make everything bigger', tiny: 'Make you more compact', bounce: 'Add some bounce!', gold: 'Can it be gold?' },
  },
  boss: {
    openings: ['Quick question!', 'Let us circle back. Now.', 'I hear you love saying no.'],
    changes: ['Make it pop', 'Also, add glitter', 'URGENT: bigger!!', 'Lets circle back forever', 'Add AI to it', 'Can we disrupt this?', 'Make it enterprise ready', 'Synergy, but faster', 'Move the needle left', 'Deck by five fifty nine'],
    lines: { spin: 'Lets pivot. Constantly.', hats: 'Everyone wears many hats', lights_off: 'Save power. Lights off.', ice: 'Zero friction, please', big: 'Think bigger!', tiny: 'We are downsizing you', bounce: 'Bounce ideas around', gold: 'Premium tier. All of it.' },
  },
  mil: {
    openings: ['So thin! Eat, then fix it.', 'I sent you a voice note.', 'Such a good child. One thing.'],
    changes: ['Love it! But gold', 'Bigger, but smaller', 'Add all the relatives', 'My sister wants pink', 'Make it auspicious', 'Voice note, 4 min 37 s', 'Put flowers on flowers', 'Ask the priest first', 'Like the neighbour, but better', 'Eat first, then redo'],
    lines: { spin: 'Do a full dance turn', hats: 'Cover your head, all', lights_off: 'Dim the lights. Romance.', ice: 'I mopped the floor', big: 'Feed them. Look, bigger!', tiny: 'You have become thin', bounce: 'Everyone must dance!', gold: 'Gold. All of it. Gold.' },
  },
};

export const SURPRISE_JOBS = ['a website for a bakery', 'a logo', 'a wedding video', 'an app for dogs', 'a poster for a lost goat', 'a tax form, but fun', 'a website for a dentist', 'a jingle for soap', 'an invitation for a cat party', 'a map of the canteen'];
