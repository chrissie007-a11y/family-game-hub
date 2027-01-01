# My BoardRoom: family game hub (like board games!)

A free family game hub. Start a table, share a 4-letter code or link, and
anyone can join from their phone with no account: just a name and a color.

Games: **Fill the Blank** (built Dec 18, 2026): a rotating judge reads a prompt
with a blank, everyone plays an answer card from a 7-card hand (or writes their
own, 3 per game), the judge picks a favorite blind, first to 5/7/10 wins. Host
picks the card level (Family / Grown-ups / After Dark); family can add their own
prompt and answer cards. Code: `src/games/fillblank.js`, cards in
`fillblank-cards.js`, later cards in
`fillblank-more.js` and `fillblank-afterdark.js`/`fillblank-afterdark2.js` (add new
cards at the end of a list only; retire cards with `RETIRED`). Phones remember the
cards they've seen and share the list at `rooms/<code>/players/<uid>/fbSeen`, so the
host deals unseen cards first (`fillblank-seen.js`). Check card changes with
`node scripts/check-fillblank.mjs`. **Cozy Isles** (moved from Claude Dec 19, 2026): the Catan-style island game,
unchanged, at `cozy/index.html` (a copy of the Claude artifact). `src/cozy-bridge.js`
answers the game's `window.claude.use('db' | 'user' | 'room')` calls with Firebase,
under `cozy/<table code>`; only players seated at that My BoardRoom table can read or
write it. `src/games/cozy.js` is the hub table and the Go to the island button.
To change the game, edit `cozy/index.html` (its one big inline script).
It seats up to 7 (`MAXP`): 19 tiles for 2 to 4, 30 for 5 or 6, 37 for 7.
**Customer Bingo** (built Dec 19, 2026): a shift-long bingo card for retail
coworkers, in a made-up preppy "Dockside" look (navy, red, white). Each player's
5 by 5 card is dealt from the room seed and their id, marks live in
`rooms/<code>/done/<uid>` with server times, and every phone works out lines,
the first Bingo and scores itself (no new database rules). Code:
`src/games/bingo.js`, squares in `bingo-squares.js` (add new squares at the
end only), styles in `bingo.css`.
**The Heist** (built Dec 19, 2026): a quick bluffing game for 2 to 8. Each
player holds two secret crew cards (Safecracker, Pickpocket, Lookout, Fence,
Informant) and claims one to make a big move; anyone can call the bluff (the
loser pays 2). Pocket loot can be stolen, stash loot is safe; first to 8/10/14
in their stash wins. Code: `src/games/heist.js`; hands in
`private/<code>/hands/<uid>`, the mover writes `rooms/<code>/hmove`, answers go
to `rooms/<code>/hresp/<uid>`, and the host's phone checks claims.
Who Said That? was built first and removed on Dec 18, 2026 (Chrissie didn't
love it); it is in the git history (commit bc1f223) if ever wanted back.

**Last Card** (built Dec 19, 2026): an original shedding card game in the
Uno style. Match the top card by suit or number; Skip, Flip (reverse), Draw 2,
Wild and Wild Draw 4. Tap "Last card!" at one card or anyone can catch you for
+2. Host picks one hand or first to 2/3 hands, and whether draw cards stack.
Four suits with their own color and symbol (Tide, Ember, Sun, Night). No card
level picker (no words on the cards). Code: `src/games/lastcard.js`. Moves go
to `private/<code>/guesses/<uid>/<id>` (existing rule, so no rules change);
the host's phone checks each move with `referee()` and deals.

**Spin & Snag** (was Pass the Hand; reworked Dec 19, 2026): a drafting game in
three rounds. A little animated table carries your hand: snag one thing, and the
rest spin on to the next player. The host picks a theme in the waiting room:
Sweet Shop (macarons, cones and scoops, sundaes and cherries on a conveyor
belt), Closet Swap (tees, sneakers, gowns and hangers on a two-rail clothing
rack), Pet Shop (kittens, fishbowls and goldfish, puppies and bones on a
spinning pet carousel), Garden Party (tulips, pots and seedlings, beehives and
bees on a potting bench) or Treasure Hunt (gems, maps and chests on a lazy susan). Every theme uses
the same deck and scoring. Code: `src/games/passhand.js` (game id is still
`passhand`), scoring in `passhand-cards.js`, names in `passhand-themes.js`, cute art there and in
`passhand-art-more.js` (helpers in `passhand-art-kit.js`), the animated tables in `passhand-scene.js`. Theme is
`rooms/<code>/settings/theme` (no rules change). Animations take a negative
delay from when they started, so live redraws don't restart them.

## Accounts

No account needed: players sign in anonymously and the device remembers
them. Optional "Save my profile with Google" links the guest profile to a
Google account (same id, nothing lost) so it follows them to other devices.
Needs Firebase console > Authentication > Sign-in method > Google enabled,
and the site's domains (`myboardroom.party` and `chrissie007-a11y.github.io`) under Authentication >
Settings > Authorized domains.

## Phone app

The site is also the phone app: people add it to their home screen (steps at
`#/app`) and it opens full screen with its own icon and bottom tabs. Same code,
same tables, updated by the same push; no app store. Code: `src/app-mode.js`
and `app-mode.css` (install, saved table, keep the screen on), `src/sw.js` (service
worker, stamped by `vite.config.js`), `public/manifest.webmanifest`, `public/icons/`.

## On the TV

`myboardroom.party/tv` is the big-screen version, for a TV's web browser (Fire
TV's Silk, or any other). Pick an open table with the remote or type its code;
phones stay the controllers. The TV only watches: it takes no seat, writes
nothing, and reads only `lobbies` and `rooms/<code>`, never `private/`.

- `tv/index.html`, `src/tv/main.js`: the page, remote keys, scaling (everything
  is laid out at 1920 x 1080). `src/tv/tv.css`: styles.
- `src/tv/scenes.js`: one scene per game. **A new game needs a scene here.**
  Never show anything a player isn't meant to see yet (Don't Say It keeps its
  words in the public table, so its scene shows finished words only).
- `src/tv/golf-tv.js`: the whole hole from above, rolling everyone's shots.
- `src/tv/cozy-tv.js`: Cozy Isles in watch-only mode (`cozy/?t=CODE&tv=1`). The
  phone that just moved leaves a copy at `rooms/<code>/done/<uid>` with hands
  and secret cards counted but not named (`forEveryone` in `cozy-bridge.js`).

No database rules changed for any of this.

## How it is hosted (free)

- **Website:** GitHub Pages (free) builds and serves the site from this repo
  on every push to `main` (see `.github/workflows/pages.yml`). Firebase
  Hosting also works: `npx firebase deploy --only hosting`.
- **Domain:** https://myboardroom.party (registered Dec 19, 2026). `public/CNAME`
  holds the name; the domain is also set in the repo's Settings > Pages >
  Custom domain. The old github.io address redirects there.
- **Live data:** Firebase Realtime Database on the free Spark plan, with
  anonymous sign-in. No credit card needed.

## Files

- `src/main.js`: the hub (profiles, home, start a table, join, waiting room, presence, host handoff).
- `src/data.js`: player colors and symbols (same as Cozy Isles), card levels, games shelf.
- `src/firebase-config.js`: paste the Firebase web config here.
- `database.rules.json`: database security rules. Paste into Firebase console > Realtime Database > Rules.

## How a game runs

The host's phone is the referee. Players write their answers and guesses to
`private/<code>/...`, which only the host can read. The host's phone shuffles
answers, publishes them without names, scores, and reveals. If the host's
phone drops off, the longest-seated player still online takes over as host.

## Run it locally (test mode)

Needs Node 20+ and Java 21 (for the emulator).

```
npm install
npm run emulators      # Firebase emulator on ports 9000 and 9099
npm run dev            # site on http://localhost:5173
```

While `apiKey` in `src/firebase-config.js` is empty, the site uses the
emulator and shows a "Test mode" banner. Add `?emu` to the URL to force it.

Note: firebase-tools 15+ needs Java 25, so this repo pins firebase-tools 14.

## Adding a game

Add a module in `src/games/` that exports `render`, `start`, `handle`,
`hostTick`, and optionally `lobbyPanel` and `defaultSettings`; register it in
`GAME_MODULES` in `src/main.js` and in `GAMES` in `src/data.js`.

## Don't Say It word packs

The original deck is the **Default** pack. Extra themed packs live in
`src/games/words/packs/`, one file each, listed in `packs/index.js` (newest last).
The host turns packs on in the waiting room: Default plus up to 10 add-on packs
at a time. New packs show a "New" badge for 3 days. Pack ids never change.
Before publishing a pack, run `node scripts/check-word-packs.mjs` (format,
at least 40 words, four banned words each, at most 15% overlap with Default).
A daily scheduled task adds one new pack.


## Mini Golf

`src/games/golf.js` runs the game; `src/games/golf/` holds the rest:
`holes.js` (every hole as a flat map), `sim.js` (ball physics, no drawing),
`scene.js` (3D and the five looks), `kit.js` (models and textures),
`sound.js`. Any hole can wear any look. three.js loads only when a golf table
opens. After changing a hole run `node scripts/check-golf.mjs [hole id]`: a bot
plays it and checks it can be finished at par. Add `easy` or `pro` to check
those levels (it uses Normal otherwise).

The host picks Easy, Normal or Pro (`LEVELS` in `sim.js`): how much of the shot
the dots show, how fast a ball can drop in the cup, and whether hard shots can
leave the course. Holes marked `safe: true` always keep the ball in.

Parts for holes: `pad(...)` in `walls` is a bank pad (full-speed bounce),
`pit(...)` in `launch` is a numbered hole that drops the ball to another spot,
and a `launch` with `line` is a ramp or a balcony edge (`x0`/`x1` limit it to
one lane). Raised levels are separate `floors` with a higher `h`.

**Table chat** (built Dec 31, 2026): a tab on the right edge of every table,
from the waiting room through the whole game, Cozy Isles included. Code:
`src/chat.js` and `src/chat.css`, called from `src/main.js` and
`src/cozy-bridge.js`. Messages live under each player's own seat at
`rooms/<code>/players/<uid>/chat` (last 40 each), so no database rules change.
`takeChat()` lifts them out of the room first, so a message never redraws a game.

**Removing a player** (built Dec 31, 2026): the host taps × on a seat in the
waiting room, or Remove a player during a game (also Players in the chat box, and
Cozy Isles' Host menu). Code: `src/eject.js`. The name is kept at
`rooms/<code>/kicked/<uid>`, which keeps that phone out until the host lets them
back in. No database rules change, so it stops that phone, not a determined
person on another one: close the table for that.

**On the site now** (built Dec 31, 2026): a card on the home page listing who has
the site open and what they're doing, with Join for open tables. Private and
closed tables are never named, and anyone can hide themselves. Code:
`src/here.js`. Entries live at `rooms/OIOI/players/<uid>` (a reserved code real
tables never get) and are deleted when a phone disconnects. No rules change.
