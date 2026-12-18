# The BoardRoom: family game hub (like board games!)

A free family game hub. Start a table, share a 4-letter code or link, and
anyone can join from their phone with no account: just a name and a color.

First game: **Who Said That?** Everyone answers a question in secret, the
answers are shown without names, and everyone guesses who wrote each one.
The host picks the card level: Family (kid-safe, default), Grown-ups or
After Dark. Family members can add their own questions, tagged by level.
The end screen keeps a family memory book of every answer.

## Accounts

No account needed: players sign in anonymously and the device remembers
them. Optional "Save my profile with Google" links the guest profile to a
Google account (same id, nothing lost) so it follows them to other devices.
Needs Firebase console > Authentication > Sign-in method > Google enabled,
and the site's domain (e.g. `<user>.github.io`) under Authentication >
Settings > Authorized domains.

## How it is hosted (free)

- **Website:** GitHub Pages (free) builds and serves the site from this repo
  on every push to `main` (see `.github/workflows/pages.yml`). Firebase
  Hosting also works: `npx firebase deploy --only hosting`.
- **Live data:** Firebase Realtime Database on the free Spark plan, with
  anonymous sign-in. No credit card needed.

## Files

- `src/main.js`: the hub (profiles, home, start a table, join, waiting room, presence, host handoff).
- `src/games/whosaid.js`: Who Said That? game. `whosaid-questions.js` is the question deck with level tags.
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
