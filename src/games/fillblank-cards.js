// Fill the Blank card deck. All cards are our own writing.
// Every card carries a level: family (kid-safe), grownups (cheeky),
// afterdark (adults only). Only cards at or below the host's level are dealt.
// Prompts use ____ for the blank. Each phone remembers the cards it has seen by
// position, so add new cards at the END of a list and never delete or reorder.
// To drop a card, put its text in RETIRED.

import { MORE_PROMPTS, MORE_ANSWERS } from './fillblank-afterdark.js';
import { AFTERDARK_PROMPTS_2, AFTERDARK_ANSWERS_2 } from './fillblank-afterdark2.js';
import { MORE_FAMILY_PROMPTS, MORE_FAMILY_ANSWERS, MORE_GROWNUP_PROMPTS, MORE_GROWNUP_ANSWERS } from './fillblank-more.js';

const prompts = {
  family: [
    "The secret ingredient in Grandma's famous pie is ____.",
    'My superpower would be ____, but only on Tuesdays.',
    "The family group chat went silent after someone sent ____.",
    'Breaking news: local raccoon arrested for ____.',
    "Nobody told me that being a grown-up would mean so much ____.",
    "The best part of any holiday is ____.",
    "Scientists have finally discovered what cats are thinking: ____.",
    "Our new family motto: ____.",
    "I would win gold at the Olympics if they added ____.",
    "Grandpa's advice for a long, happy life: ____.",
    "The real reason the dog ran away: ____.",
    "My last three internet searches were all about ____.",
    "Coming soon to a theater near you: ____, the musical.",
    "The worst thing to find in your sandwich: ____.",
    "If I ruled the world, every Friday would include ____.",
    "Things got awkward at the reunion when Uncle Ray brought up ____.",
    "The new board game everyone's talking about: ____.",
    "My guilty pleasure is ____.",
    "Instead of a pumpkin, this year we're carving ____.",
    "Never go camping without ____.",
    "My spirit animal is ____.",
    "The first rule of Game Night: no ____.",
    "Mom's favorite child is whoever brings ____.",
    "I can't sleep without ____.",
    "Today's weather: sunny, with a chance of ____.",
    "The thing I'd save first in a fire: ____.",
    "Introducing the newest flavor of ice cream: ____.",
    "The real reason I was late: ____.",
    "My autobiography is called ____.",
    "What's that smell? Oh, it's just ____.",
    "In the year 3000, people will laugh at us for ____.",
    "My hidden talent is ____.",
    "The perfect gift for the person who has everything: ____.",
    "What's hiding at the back of the fridge? ____.",
    "Tonight on the cooking show: ____ three ways.",
    "Step one of my morning routine: ____.",
    "The pirate's treasure chest was full of ____.",
    "If our family had a reality show, the first episode would be about ____.",
  ],
  grownups: [
    "My therapist says I need to stop ____.",
    "The HR department has asked us to stop ____.",
    "My dating profile says I enjoy long walks and ____.",
    "What I really did at the office party: ____.",
    "The wedding was perfect until ____.",
    "Adulting tip: when in doubt, ____.",
    "I spent my entire paycheck on ____.",
    "What's keeping my marriage together? ____.",
    "The wine pairs beautifully with ____.",
    "My New Year's resolution lasted until ____.",
    "Nothing says 'I've given up' quite like ____.",
    "My boss caught me ____.",
    "The neighbors called the police because of ____.",
    "Things I'd never admit at a dinner party: ____.",
    "The real reason the book club meets every month: ____.",
    "My kids will need therapy because of ____.",
    "I knew the honeymoon was over when ____.",
    "What happens in Vegas: ____.",
    "My most expensive mistake involved ____.",
    "Hangover cure, grandma-approved: ____.",
    "My love language is ____.",
    "The first thing I do when the kids are finally asleep: ____.",
    "The group chat is called 'Wine Moms Against ____'.",
    "Midlife crisis, step one: ____.",
    "Tonight's after-party theme: ____.",
    "The note I left for my roommate: 'Please stop ____.'",
    "Why I got uninvited from Thanksgiving: ____.",
    "My browser history is 90% ____.",
  ],
  afterdark: [
    "Nothing kills the mood faster than ____.",
    "My safe word is ____.",
    "The hotel charged me extra for ____.",
    "What's in the nightstand drawer? ____.",
    "Last night got wild after someone suggested ____.",
    "My most embarrassing dating app photo involves ____.",
    "The cruise ship's adults-only deck is famous for ____.",
    "Sexy time is better with ____.",
    "The bachelorette party went downhill after ____.",
    "My ex still texts me about ____.",
    "I'd do anything for love, but I won't do ____.",
    "The real reason the hot tub is closed: ____.",
    "What I whisper at 2 a.m.: ____.",
    "Walk of shame, but make it ____.",
    "My secret fantasy involves ____.",
    "The spicy book club's next pick: Fifty Shades of ____.",
    "Not tonight, honey. I have ____.",
    "The strangest thing I've done to get a second date: ____.",
    "Vegas wedding chapel package includes ____.",
    "What I put on my body when I want to feel sexy: ____.",
    "The couples' retreat ended early because of ____.",
    "Nobody warned me that being single at 40 meant ____.",
  ],
};

const answers = {
  family: [
    'A suspiciously quiet toddler', 'Grandma on speakerphone', 'Forty-seven tiny spoons', 'A raccoon in a tuxedo',
    'Leftover meatloaf', 'The Wi-Fi password', 'Socks with sandals', 'A dramatic sigh',
    'Interpretive dance', 'An emotional support goldfish', 'Way too much glitter', 'The good scissors',
    'A nap that lasts three days', 'Dad jokes', 'An angry goose', 'Accidentally replying all',
    'The last slice of pizza', 'Mom\'s "I\'m not mad, I\'m disappointed" face', 'Unlimited breadsticks', 'A haunted toaster',
    'Stepping on a LEGO', 'Pretending to know the words', 'A llama named Kevin', 'Burnt toast',
    'Losing the TV remote', 'Grandpa\'s fanny pack', 'Too many cats', 'A very confident pigeon',
    'Yelling "MINE!"', 'Elbows on the table', 'A surprise visit from the in-laws', 'Matching family pajamas',
    'Hiding in the bathroom', 'An unreasonable amount of cheese', 'Waving at someone who wasn\'t waving at you', 'A tiny hat for a hamster',
    'Mystery casserole', 'The group chat', 'Doing the robot', 'Being "almost there"',
    'Uncle Ray\'s fishing stories', 'A banana in your pocket', 'The floor is lava', 'A slightly damp sock',
    'Snack-sized regrets', 'A pirate ship made of pancakes', 'Taking 400 selfies', 'Accidentally waving at a stranger',
    'One more episode', 'Talking to plants', 'A cardboard box fort', 'Gravy on everything',
    'A goat in pajamas', 'Getting lost in IKEA', 'Bubble wrap', 'A karaoke solo nobody asked for',
    'The "smell test"', 'A trampoline in the living room', 'Napping in the car', 'Way too many throw pillows',
    'Ninja moves', 'Free samples at the grocery store', 'A sneeze that lasts forever', 'Cold pizza for breakfast',
    'Grandma\'s purse full of candy', 'A burrito the size of a baby', 'A mysterious Tupperware', 'Socks that never match',
    'Overly competitive Monopoly', 'A unicorn with an attitude', 'Hiccups at the worst moment', 'Running out of toilet paper',
    'Ugly holiday sweaters', 'A squirrel with a plan', 'Microwaving fish at work', 'Dancing like nobody\'s watching',
    'Walking into a spider web', 'The neighbor\'s leaf blower', 'A sock puppet show', 'A very long voicemail',
    'Spilling coffee on your shirt', 'Grandpa\'s recliner', 'Eating cereal at midnight', 'A llama spitting contest',
    'Your phone at 1% battery', 'Waffles', 'A wizard\'s hat', 'Singing in the car',
    'Losing a flip-flop', 'A sneaky cookie', 'The world\'s largest rubber duck', 'Pretending to be busy',
    'Five raccoons in a trench coat', 'Brain freeze', 'Mom\'s minivan', 'Way too much hot sauce',
    'A dramatic slow-motion run', 'An awkward hug', 'The dog eating homework', 'Elevator music',
    'Sticky fingers', 'Glow sticks', 'Grandma\'s dentures', 'An unexpected mariachi band',
    'Hiding vegetables in brownies', 'A tiny crown', 'Pretending to sleep', 'An inflatable dinosaur costume',
    'Fake crying', 'Napping under the desk', 'A suspicious smell from the basement', 'Using the good china',
    'Bringing a salad to a pizza party', 'Arguing about the thermostat', 'The ice cream truck song', 'A whole rotisserie chicken',
  ],
  grownups: [
    'Boxed wine', 'A strongly worded email', 'Pretending to work from home', 'My third divorce',
    'Crying in the car', 'An open bar', 'Passive-aggressive sticky notes', 'Day drinking',
    'My credit score', 'Tax season', 'A mortgage I can\'t afford', 'Splitting the bill evenly',
    'Ghosting my dentist', 'A very expensive candle', 'Unread emails', 'Sweatpants at a wedding',
    'Regret', 'Drunk texting my boss', 'Two-for-one margaritas', 'The mother-in-law',
    'A midlife crisis convertible', 'Faking sick', 'Hiding from the neighbors', 'Wine o\'clock',
    'A three-hour meeting that could have been an email', 'Pretending to understand taxes', 'Back pain', 'A minivan with a spoiler',
    'An emotional breakdown in aisle seven', 'Screaming into a pillow', 'A tequila sunrise at 9 a.m.', 'The HOA',
    'Cancelling plans and feeling great about it', 'Taking the long way home on purpose', 'A gym membership I never use', 'Expired coupons',
    'An office romance', 'Stalking my ex on social media', 'Hiding snacks from the kids', 'A hot tub full of strangers',
    'Lying about my age', 'Questionable tattoos', 'A cheeky little nap at work', 'My browser history',
    'Way too much eyeliner', 'A bachelor party in Vegas', 'Karaoke after midnight', 'Selling everything and moving to a boat',
    'Bad decisions', 'Doing my taxes drunk', 'Two shots of espresso and a dream', 'A fake mustache',
    'Getting carded at 45', 'Sneaking out of my own party', 'Being "fine"', 'A suspiciously large Amazon order',
    'A wine glass the size of my head', 'Napping in the parking lot', 'Spanx', 'Pretending to like jazz',
    'Accidentally liking an old photo', 'Hiding in the pantry', 'An open marriage', 'A hangover that lasts two days',
    'Crying at a commercial', 'An intervention', 'Bribing the kids', 'The good tequila',
  ],
  afterdark: [
    'Handcuffs with fuzzy pink fur', 'A walk of shame', 'Skinny-dipping', 'Body glitter in places it shouldn\'t be',
    'A very busy waterbed', 'Edible underwear', 'Mood lighting', 'A Brazilian wax',
    'Whipped cream and bad intentions', 'A sexy firefighter calendar', 'Thong tan lines', 'Making out in a coat closet',
    'A one-night stand', 'Dirty talk with a stutter', 'Role-playing as tax accountants', 'Morning breath',
    'A suspiciously quiet honeymoon suite', 'Getting caught', 'An awkward strip tease', 'A mirror on the ceiling',
    'Body shots', 'A booty call at 3 a.m.', 'Sexting the wrong person', 'Lingerie from the clearance bin',
    'A lap dance gone wrong', 'Fifty shades of beige', 'Sweaty hotel sheets', 'A very flexible yoga instructor',
    'Love bites', 'The bedroom ceiling', 'Accidentally saying my ex\'s name', 'A happy ending',
    'Spanking', 'A blindfold', 'Leaving the light on', 'Leaving the light off',
    'Silk sheets', 'Getting frisky in a tent', 'A hot pool boy', 'Massage oil everywhere',
    'Hickeys at a job interview', 'Netflix and actually chilling', 'Being "flexible"', 'A naughty nurse costume',
    'Being tied up in meetings, literally', 'Sneaking into the hot tub after hours', 'Clothing optional', 'A pole dancing class',
    'Breakfast in bed, and then some', 'An extremely thin wall', 'Steamed-up car windows', 'Very loud neighbors',
    'A shower for two', 'Skinny jeans and bad decisions', 'Tan lines',
    'A thirst trap', 'Something vibrating in the nightstand', 'Playing doctor', 'The last condom in the box',
  ],
};

// How many cards each level had before Dec 31, 2026, when phones started
// remembering. Phones begin by counting these as seen, so newer cards come first.
const FIRST = { prompts: { family: 38, grownups: 28, afterdark: 22 }, answers: { family: 116, grownups: 68, afterdark: 59 } };

prompts.family.push(...MORE_FAMILY_PROMPTS);
prompts.grownups.push(...MORE_GROWNUP_PROMPTS);
prompts.afterdark.push(...MORE_PROMPTS, ...AFTERDARK_PROMPTS_2);
answers.family.push(...MORE_FAMILY_ANSWERS);
answers.grownups.push(...MORE_GROWNUP_ANSWERS);
answers.afterdark.push(...MORE_ANSWERS, ...AFTERDARK_ANSWERS_2);

// Near copies of other cards, no longer dealt.
const RETIRED = new Set(['Accidentally waving at a stranger', 'Tan lines', 'Skinny jeans and bad decisions', 'Napping in the parking lot', 'Hickeys at a job interview', 'My browser history']);

// Cards about little kids or school. Fine on their own, left out of After Dark games.
const KIDS = new Set([
  'A suspiciously quiet toddler', 'Hiding snacks from the kids', 'Bribing the kids', 'A burrito the size of a baby',
  'The boy who ate the whole cake', 'A wobbly tooth', 'The homework I definitely did', 'Eleven cousins in one tent', 'Glue, glitter and no supervision',
  'The tooth fairy left me ____ instead of money.', 'The bedtime story ended with ____.', 'The substitute teacher quit because of ____.',
  'The school cafeteria is now serving ____.', 'The class pet is ____.', "The gym teacher's favorite exercise is ____.",
  "Mom's favorite child is whoever brings ____.", 'My kids will need therapy because of ____.', 'The first thing I do when the kids are finally asleep: ____.',
]);

const tag = (obj, first) => Object.entries(obj).flatMap(([level, list]) => list
  .map((text, i) => ({ id: `${level}-${i}`, text, level, old: i < first[level], kids: KIDS.has(text) }))
  .filter((c) => !RETIRED.has(c.text)));

export const PROMPTS = tag(prompts, FIRST.prompts);
export const ANSWERS = tag(answers, FIRST.answers);
