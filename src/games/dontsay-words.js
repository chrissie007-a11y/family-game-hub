// Don't Say It word deck. Our own list. Each line: Word|banned|banned|banned|banned
import familyA from './words/family-a.js';
import familyB from './words/family-b.js';
import familyC from './words/family-c.js';
import familyD from './words/family-d.js';
import familyE from './words/family-e.js';
import familyF from './words/family-f.js';
import familyG from './words/family-g.js';
import grownupsB from './words/grownups-b.js';
import afterdarkB from './words/afterdark-b.js';
import { PACKS } from './words/packs/index.js';

// Levels: family (kid-safe), grownups (cheeky), afterdark (adults only).

const family = `
Pizza|cheese|slice|Italian|pepperoni
Birthday|cake|candles|party|age
Snowman|carrot|winter|cold|build
Dentist|teeth|cavity|drill|floss
Pirate|ship|treasure|parrot|eye patch
Volcano|lava|erupt|mountain|hot
Rainbow|colors|rain|sky|pot of gold
Library|books|borrow|quiet|read
Penguin|bird|ice|tuxedo|Antarctica
Pajamas|sleep|bed|night|clothes
Popcorn|movie|butter|kernel|pop
Grandma|grandmother|old|family|cookies
Homework|school|teacher|study|assignment
Dinosaur|extinct|T. rex|fossil|Jurassic
Toothbrush|teeth|paste|bristles|brush
Umbrella|rain|wet|open|stay dry
Campfire|marshmallow|wood|camping|flames
Astronaut|space|moon|rocket|NASA
Sandwich|bread|lunch|ham|slice
Hiccups|breath|water|scare|throat
Ladder|climb|steps|rungs|tall
Mermaid|fish|tail|ocean|Ariel
Bubble|soap|blow|pop|float
Alarm clock|wake|morning|ring|snooze
Waffle|breakfast|syrup|pancake|squares
Fireworks|July|explode|sky|bang
Dragon|fire|wings|breathe|scales
Robot|machine|metal|beep|computer
Pillow fight|bed|feathers|hit|sleepover
Scarecrow|crow|farm|straw|field
Thunder|lightning|storm|loud|rumble
Sunscreen|sun|burn|lotion|beach
Treehouse|tree|kids|build|fort
Lemonade|lemon|stand|sugar|drink
Garbage truck|trash|bin|collect|smell
Hamster|wheel|pet|rodent|cage
Seesaw|playground|up|down|balance
Ice cream|cone|cold|scoop|sundae
Zebra|stripes|horse|black|white
Kangaroo|Australia|jump|pouch|baby
Magician|magic|rabbit|hat|trick
Snorkel|swim|underwater|breathe|mask
Bicycle|pedal|wheels|ride|bike
Haircut|barber|scissors|short|salon
Thanksgiving|turkey|November|thankful|holiday
Halloween|costume|candy|trick|October
Christmas|December|Santa|tree|presents
Easter|bunny|eggs|spring|hunt
Valentine|love|heart|February|card
Pumpkin|orange|Halloween|pie|carve
Snowball|throw|fight|cold|snow
Igloo|ice|Arctic|house|snow
Tornado|wind|spin|storm|Kansas
Butterfly|wings|caterpillar|insect|fly
Spider|web|legs|eight|bug
Jellyfish|sting|ocean|clear|wobbly
Octopus|tentacles|eight|ocean|ink
Shark|teeth|fin|ocean|bite
Peanut butter|jelly|sandwich|spread|nuts
Spaghetti|pasta|meatballs|noodles|sauce
Taco|Mexican|shell|Tuesday|beef
Hot dog|bun|mustard|sausage|ketchup
Cereal|bowl|milk|breakfast|box
Pancake|syrup|flip|breakfast|flat
Toaster|bread|toast|kitchen|pop
Microwave|heat|kitchen|beep|popcorn
Refrigerator|cold|food|kitchen|fridge
Vacuum|clean|carpet|dust|suck
Doorbell|ring|door|visitor|button
Mailbox|letters|post|mail|box
Backpack|school|bag|carry|straps
Crayon|color|draw|wax|box
Glue|stick|paste|craft|glitter
Scissors|cut|paper|sharp|blades
Puzzle|pieces|fit|jigsaw|picture
Kite|fly|string|wind|sky
Sandcastle|beach|bucket|build|tower
Swimming pool|swim|water|dive|lifeguard
Roller coaster|ride|loop|amusement park|scream
Carousel|horses|ride|round|merry-go-round
Ferris wheel|ride|tall|fair|round
Zoo|animals|cages|visit|lion
Circus|clown|tent|acrobat|ringmaster
Clown|red nose|funny|circus|makeup
Superhero|cape|powers|save|villain
Princess|castle|crown|prince|royal
Castle|king|queen|tower|moat
Knight|armor|sword|horse|castle
Wizard|magic|wand|spell|Harry
Ghost|boo|scary|haunted|white
Vampire|blood|fangs|Dracula|bat
Zombie|undead|brains|walk|dead
Witch|broom|spell|hat|cauldron
Unicorn|horn|horse|magic|rainbow
Teddy bear|stuffed|toy|hug|cuddle
Video game|controller|play|screen|level
Remote control|TV|channel|buttons|couch
Selfie|photo|phone|camera|smile
Emoji|smiley|text|face|icon
Password|login|secret|computer|letters
Wi-Fi|internet|signal|router|connect
Headphones|music|ears|listen|wireless
Battery|charge|power|dead|AA
Flashlight|light|dark|torch|beam
Compass|north|direction|map|needle
Map|directions|lost|road|GPS
Passport|travel|country|stamp|airport
Airport|plane|fly|gate|security
Suitcase|pack|travel|luggage|clothes
Hotel|room|stay|night|check in
Beach|sand|ocean|waves|sun
Island|ocean|water|land|deserted
Desert|sand|hot|camel|dry
Jungle|trees|monkeys|rainforest|vines
Mountain|climb|peak|tall|snow
Waterfall|water|fall|river|Niagara
Cave|dark|bats|rock|underground
Farm|cows|barn|tractor|farmer
Tractor|farm|drive|plow|John Deere
Cowboy|horse|hat|ranch|lasso
Horse|ride|saddle|gallop|pony
Chicken|egg|cluck|bird|farm
Cow|milk|moo|farm|udder
Pig|oink|mud|bacon|farm
Sheep|wool|baa|lamb|flock
Goat|horns|cheese|farm|kid
Duck|quack|pond|bird|swim
Frog|jump|green|lily pad|ribbit
Turtle|shell|slow|reptile|sea
Snail|slow|shell|slime|garden
Bee|honey|sting|buzz|hive
Owl|hoot|night|bird|wise
Parrot|talk|bird|colorful|pirate
Giraffe|neck|tall|spots|Africa
Elephant|trunk|big|gray|ears
Monkey|banana|swing|ape|zoo
Lion|roar|mane|king|jungle
Tiger|stripes|cat|orange|roar
Bear|grizzly|hibernate|honey|teddy
Raccoon|mask|trash|night|bandit
Squirrel|nuts|tree|tail|acorn
Skunk|smell|stripe|spray|black
Dog|bark|pet|puppy|woof
Cat|meow|pet|kitten|purr
Goldfish|bowl|orange|pet|swim
Puppy|dog|baby|young|cute
Snowflake|snow|cold|unique|winter
Sunflower|yellow|seeds|tall|flower
Rose|flower|red|thorns|love
Cactus|desert|spikes|plant|prickly
Mushroom|fungus|pizza|forest|toad
Garden|plants|flowers|grow|dig
Lawn mower|grass|cut|yard|engine
Sprinkler|water|lawn|grass|spray
Fire truck|fire|red|siren|ladder
Police car|cop|siren|lights|arrest
Ambulance|hospital|siren|emergency|sick
School bus|yellow|kids|ride|driver
Helicopter|fly|blades|spin|chopper
Submarine|underwater|navy|periscope|ocean
Train|tracks|choo|station|engine
Rocket|space|launch|blast|NASA
Skateboard|wheels|ride|board|tricks
Trampoline|jump|bounce|backyard|high
Hide and seek|hide|seek|count|find
Tag|you're it|chase|run|game
Hopscotch|chalk|squares|jump|hop
Jump rope|skip|rope|jump|swing
Board game|dice|play|pieces|family
Chess|king|queen|checkmate|board
Cards|deck|shuffle|deal|poker
Dice|roll|six|cube|numbers
Piano|keys|music|play|instrument
Guitar|strings|strum|music|rock
Drums|beat|sticks|loud|band
Violin|strings|bow|music|orchestra
Karaoke|sing|microphone|song|lyrics
Concert|music|band|stage|tickets
Movie theater|film|popcorn|screen|seats
Cartoon|animated|kids|TV|drawing
Comic book|superhero|pictures|panels|Marvel
Newspaper|news|read|paper|daily
Chef|cook|kitchen|food|restaurant
Doctor|medicine|hospital|sick|nurse
Teacher|school|class|students|lesson
Firefighter|fire|truck|hose|rescue
Mail carrier|letters|deliver|mail|post
Farmer|farm|crops|tractor|animals
Pilot|plane|fly|cockpit|airport
Lifeguard|pool|beach|save|whistle
Plumber|pipes|toilet|leak|fix
Librarian|books|library|quiet|shh
Baby|infant|cry|diaper|newborn
Diaper|baby|change|wet|poop
Bathtub|bath|bubbles|wash|water
Shower|water|wash|clean|soap
Toilet|bathroom|flush|seat|potty
Toothpaste|teeth|brush|tube|mint
Hair dryer|hair|blow|hot|dry
Mirror|reflection|look|glass|face
Sunglasses|sun|eyes|shades|dark
Necklace|jewelry|neck|chain|wear
Sneakers|shoes|running|laces|feet
Socks|feet|pair|shoes|warm
Mittens|hands|gloves|winter|warm
Scarf|neck|warm|winter|wrap
Rain boots|rain|puddle|feet|rubber
Raincoat|rain|jacket|wet|hood
Sweater|warm|knit|wool|cozy
Hug|arms|squeeze|love|embrace
Wink|eye|blink|flirt|one
Yawn|tired|mouth|sleepy|open
Sneeze|achoo|nose|bless you|cold
Tickle|laugh|fingers|giggle|feet
Snore|sleep|loud|noise|nose
Nap|sleep|short|afternoon|rest
Sleepover|friends|night|pajamas|party
Picnic|basket|blanket|park|food
Road trip|car|drive|travel|vacation
Camping|tent|outdoors|fire|sleeping bag
Fishing|fish|rod|hook|lake
Bowling|pins|ball|strike|lane
Soccer|ball|goal|kick|field
Basketball|hoop|dribble|court|shoot
Baseball|bat|pitch|home run|ball
Football|touchdown|quarterback|Super Bowl|ball
Tennis|racket|ball|net|serve
Golf|club|hole|ball|tee
Olympics|gold|medal|games|athletes
Marathon|run|race|miles|26
Trophy|win|cup|award|prize
Bridge|cross|river|over|Golden Gate
Statue of Liberty|New York|torch|green|France
Eiffel Tower|Paris|France|tall|iron
Moon|night|sky|full|crescent
Sun|hot|bright|day|star
Star|sky|night|twinkle|shine
Earth|planet|world|home|globe
Cloud|sky|white|rain|fluffy
Rainstorm|rain|thunder|wet|weather
Wind|blow|breeze|air|gust
`;

const grownups = `
Hangover|drink|headache|morning|alcohol
Mortgage|house|loan|bank|payment
Taxes|IRS|April|money|return
Coffee|caffeine|morning|cup|Starbucks
Wine|grapes|red|glass|drink
Beer|drink|brew|bar|alcohol
Margarita|tequila|lime|salt|drink
Happy hour|drinks|bar|cheap|after work
Divorce|marriage|split|lawyer|ex
Honeymoon|wedding|trip|married|newlyweds
Bachelor party|groom|wedding|guys|Vegas
Midlife crisis|age|forty|sports car|crisis
Retirement|old|work|stop|pension
Paycheck|money|salary|work|payday
Boss|work|manager|job|office
Meeting|work|conference|office|agenda
Email|inbox|send|message|work
Commute|traffic|drive|work|train
Gym|workout|exercise|weights|fit
Diet|food|lose|weight|eat
Wrinkles|skin|old|face|age
Gray hair|old|hair|color|age
Reading glasses|eyes|read|old|see
Back pain|back|ache|hurt|spine
Nap time|sleep|afternoon|tired|rest
In-laws|spouse|parents|family|married
Babysitter|kids|watch|pay|night out
Minivan|car|family|soccer mom|seats
Carpool|drive|share|ride|kids
Laundry|clothes|wash|dryer|fold
Dishes|wash|sink|plates|clean
Grocery store|food|shop|cart|aisle
Coupon|discount|save|clip|deal
Credit card|pay|plastic|debt|Visa
Budget|money|spend|plan|save
Landlord|rent|apartment|tenant|lease
Neighbor|next door|house|street|fence
HOA|neighborhood|rules|fees|association
Dating app|swipe|match|Tinder|profile
Blind date|meet|stranger|setup|first
Ex|former|boyfriend|girlfriend|breakup
Wedding|marry|bride|groom|ceremony
Engagement ring|propose|diamond|finger|marry
Anniversary|years|celebrate|married|date
Karaoke night|sing|bar|microphone|drunk
Tattoo|ink|skin|needle|art
Selfie stick|photo|phone|pole|tourist
Online shopping|Amazon|order|cart|delivery
Netflix|stream|binge|show|watch
Podcast|listen|episode|audio|show
Group chat|text|friends|phone|message
Voicemail|phone|message|beep|leave
Password reset|forgot|login|email|account
Spam|email|junk|unwanted|filter
Road rage|angry|drive|traffic|honk
Parking ticket|fine|car|meter|police
Speeding ticket|cop|fast|car|fine
Jury duty|court|trial|summons|judge
Hot flash|menopause|sweat|hot|women
Botox|wrinkles|injection|face|lips
Spa day|massage|relax|facial|treat
Golf course|golf|holes|green|clubs
Book club|read|wine|discuss|women
Garage sale|sell|stuff|driveway|cheap
Lottery ticket|win|numbers|jackpot|scratch
Casino|gamble|Vegas|slots|poker
Las Vegas|Nevada|casino|Strip|sin city
Cruise|ship|ocean|vacation|buffet
Open bar|free|drinks|wedding|bartender
Designated driver|drive|sober|drunk|car
Office party|work|holiday|drinks|coworkers
`;

const afterdark = `
Kiss|lips|smooch|mouth|peck
Skinny-dip|naked|swim|clothes|pool
Lingerie|underwear|lace|sexy|bra
Booty call|late|text|hookup|night
One-night stand|hookup|once|stranger|morning
Hickey|neck|bite|mark|kiss
Strip tease|dance|clothes|off|sexy
Handcuffs|police|wrists|lock|kinky
Mistletoe|kiss|Christmas|hang|plant
Spanking|butt|hit|naughty|hand
Lap dance|stripper|chair|dance|sit
Thong|underwear|butt|string|bikini
Massage oil|rub|oil|back|slippery
Blindfold|eyes|cover|see|tie
Hot tub|water|bubbles|hot|jacuzzi
Bedroom|bed|sleep|room|sex
Flirt|wink|crush|charm|tease
Make out|kiss|tongue|couple|lips
Cuddle|hug|snuggle|bed|spoon
Spooning|cuddle|bed|behind|lie
Nudist beach|naked|beach|clothes|sand
Pole dance|stripper|pole|dance|spin
Walk of shame|morning|home|last night|clothes
Wingman|bar|help|friend|pick up
Pickup line|flirt|bar|cheesy|say
Bachelorette party|bride|girls|night|strippers
Stripper|dance|pole|money|club
Sexting|text|phone|naughty|photos
Love handles|waist|fat|sides|hold
Cougar|older|woman|younger|man
Sugar daddy|rich|older|money|young
Friends with benefits|friends|sex|casual|relationship
Third wheel|couple|alone|extra|date
Afterglow|after|happy|glow|satisfied
Pillow talk|bed|whisper|talk|night
Bubble bath|bath|bubbles|tub|candles
Body shot|tequila|drink|lick|salt
Tan lines|sun|bikini|white|skin
Bed head|hair|morning|messy|sleep
Morning after|night|hangover|wake|regret
Love bite|hickey|neck|mark|bite
Peep show|watch|window|naked|booth
Lipstick|lips|red|makeup|kiss
Playboy|magazine|bunny|Hefner|mansion
Wedding night|married|honeymoon|bride|bed
Speed dating|minutes|date|tables|quick
Tinder|swipe|app|date|match
`;

const slug = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Ids come from the word itself, so adding words never shuffles anyone's
// "already seen" list. The same word only appears once, at its mildest level.
function build(sets) {
  const seen = new Set();
  const out = [];
  for (const [level, txts] of sets) {
    for (const txt of txts) {
      for (const line of txt.trim().split('\n')) {
        const [word, ...rest] = line.split('|').map((s) => s.trim());
        const banned = rest.filter(Boolean);
        const key = slug(word || '');
        const loose = key.replace(/-/g, '').replace(/s$/, '');
        if (!key || banned.length < 3 || seen.has(loose)) continue;
        seen.add(loose);
        out.push({ id: `${level[0]}-${key}`, word, banned: banned.slice(0, 4), level });
      }
    }
  }
  return out;
}

// The Default pack: every word that was in the game before packs.
const DEFAULT_WORDS = build([
  ['family', [family, familyA, familyB, familyC, familyD, familyE, familyF, familyG]],
  ['grownups', [grownups, grownupsB]],
  ['afterdark', [afterdark, afterdarkB]],
]).map((w) => ({ ...w, pack: 'default' }));

// Extra packs (words/packs). Ids are "p-<pack>-<word>", so a pack word never
// clashes with a Default word or another pack's. A word can be in more than
// one pack; when both packs are on, the deck keeps it once.
function packWords(pack) {
  const seen = new Set();
  const out = [];
  for (const line of String(pack.words || '').trim().split('\n')) {
    const [word, ...rest] = line.split('|').map((x) => x.trim());
    const banned = rest.filter(Boolean);
    const key = slug(word || '');
    if (!key || banned.length < 3 || seen.has(key)) continue;
    seen.add(key);
    out.push({ id: `p-${pack.id}-${key}`, word, banned: banned.slice(0, 4), level: pack.level || 'family', pack: pack.id });
  }
  return out;
}

export const WORDS = [...DEFAULT_WORDS, ...PACKS.flatMap(packWords)];
export const looseKey = (word) => slug(word).replace(/-/g, '').replace(/s$/, '');

// The packs a host can pick: Default first, then the rest, newest last.
export const WORD_PACKS = [
  { id: 'default', name: 'Default', blurb: 'The original deck: over 2,000 words.', level: 'family', added: '', count: DEFAULT_WORDS.length },
  ...PACKS.map((p) => ({ id: p.id, name: p.name, blurb: p.blurb || '', level: p.level || 'family', added: p.added || '', count: WORDS.filter((w) => w.pack === p.id).length })),
];
