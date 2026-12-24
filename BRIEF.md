# Time Loan: brief

Dodge a hail of projectiles. Hold to slow the world down, but every second is only borrowed, and it has to be repaid with interest.

## The twist: debt is a weapon

The time you borrow does not vanish. It gathers around you as a visible, growing, ticking ball of debt.
- Let go and you throw the debt. Whatever it hits must repay it on the spot: decades pass for it in a second. Machines rust and fall apart, projectiles crumble to dust, seeds grow into trees that then give you cover.
- The more debt in one throw, the bigger the area and the multiplier. But interest grows faster and faster while you hold.
- If the ball hits nothing, or you hold it past its due date, you have to pay yourself: the world runs in fast-forward until it is settled.
- So every second in slow motion is both a rescue and a loaded weapon, and the best players borrow on purpose when nothing is threatening them.
- Different opponents age differently and usefully: one becomes a bridge or a shield, one splits, one gets more dangerous if you age it only halfway.

Theme suggestion: a strange bank of time with clockwork debt collectors as opponents. Show the debt directly on the character, not just as a number in a corner.

## Two players

Both in one arena. Thrown debt hits the rival, who then has to live through a few seconds in fast-forward while you carry on at normal speed. Solve cleanly what happens when both slow time at once.

## Controls

Move by dragging, mouse or WASD. Hold and release a second finger, mouse button or Space to borrow and throw; aiming must also work with one thumb, for example by throwing in the direction of movement. For two players: a zone per player on touch, or two key groups.

## Main risk

Three things at once (dodge, borrow, throw) can overwhelm. Teach them one after another within the first run. How much debt you carry and when it falls due must be readable without looking away from the character.

## Requirements for every game in this series

**Languages.** German and English, complete: every menu, hint, result, button, aria-label, page title and copied result text. Pick the language from `navigator.language` (German for `de*`, otherwise English), with a visible DE/EN switch that is remembered. Keep all strings in one file with the same keys for both languages, and test that the keys match. German uses informal "du", real umlauts and natural phrasing, not word-for-word translation. German text is longer: check it fits on a phone.

**Devices.** Equally good on phone and desktop. Touch, mouse and keyboard all work. Test 360x640 and 390x844 portrait, 844x390 landscape and 1440x900. No sideways scrolling, no page scroll or zoom while playing, touch targets at least 44 px, respect safe areas.

**Two players.** On one shared device, no server and no accounts. It must work both with two people touching one phone or tablet and with one keyboard on desktop. Single player stays the main mode.

**Feel.** Rules clear within 10 seconds of playing, taught inside the first run rather than by a wall of text. Instant restart. When you lose, it is clear why. Hard to master: skill must beat luck. Best scores kept in localStorage, and the game still runs when storage is blocked.

**Tech.** Plain HTML, CSS and JavaScript modules, no build step and no runtime dependencies, no requests to other servers (no web fonts, no CDN, no tracking). Graphics drawn in code, sound synthesised with WebAudio, with a mute button. Rules live in their own module without DOM access, use a seeded random generator and a fixed time step, so play is identical at 60 and 144 Hz. Runs from any static server, including from a subfolder.

**Look.** Its own distinct art direction that fits this game. Not a generic neon-on-black look, and not a copy of the sister games.

**Accessibility.** Respect `prefers-reduced-motion`, no harsh flashing, never rely on colour alone.

**Tests.** `node --test` for the rules and the translations. Also write simple bots of different skill, and use them to tune: a beginner's run lasts about 30 to 90 seconds, a stronger bot clearly outscores a weaker one, and no bot survives forever with a dull safe strategy. Keep each simulation under about a minute.

## Publishing

The user asked for each game to be published on GitHub Pages by GitHub Actions. Pages is already enabled for this repository, and `.github/workflows/pages.yml` is in place: on a push to `main` it runs `npm test`, and only if that passes it publishes the folder `public/`.
- Everything the browser needs lives in `public/`, with `public/index.html` as the start page. Nothing else gets published, and the site is open to anyone with the link, so keep notes, bots and tests outside it.
- Tests live in `tests/`, and `package.json` has a `test` script running `node --test`.
- The game is served from the subfolder `/time-loan/`, so all paths are relative.
- The first push that contains `public/` starts the pipeline, so push only once the game is playable.
- Address: https://johannesrabauer.github.io/time-loan/

## Fun comes first

The user cares most about gameplay: is it really fun, is the progression right, can you play it through, do look and feel hold up? Working and tested is not enough.

**Play it yourself.** Bots prove balance, not fun. Play many full runs in a real browser with real input, in every mode, and write down where it is dull, confusing, unfair or sluggish. Play first as someone who has never seen it, then as someone who wants the record. Fix the worst thing, play again, and repeat until a round turns up nothing serious.

**Progression within a run.** A small success in the first 10 seconds. After that something new roughly every 20 to 40 seconds (a new kind of creature, object, rule or place), each introduced safely before it gets dangerous. Tension rises in waves with short breathers, not in a straight line.

**Progression across runs.** A reason to come back on run 5 and on run 50: goals that teach better play, things to unlock that change how you play and not just colours, a daily challenge that is the same for everyone. No guilt mechanics, no waiting timers, no grind.

**Feel.** Every input answers at once in picture and sound. Big moments get a short freeze, a bit of shake and a rising sound; small ones stay small. Restart takes under a second. The end screen shows what you nearly had.

**Add cool things.** Once the core is fun, add two to four features that deepen the twist. Leave out anything that is only more content.

Record what you found and changed in a short `PLAYTEST.md`.

## Done means

- Playable start to finish in one-player and two-player mode, in both languages, checked in a real browser at the sizes above with no console errors
- Tests pass
- You played it through yourself in every mode, and the last round of play turned up nothing serious
- `README.md` in English with a German section: what it is, how to play, controls, how to run and test it
- The pipeline has run green and the published page loads and plays
- Committed in sensible steps and pushed to `main` of this repository

Not included unless the user asks: making the repository public (it stays private), a licence, accounts, online play, ads.

Local test server: use port 4179, since sister games are built at the same time on this computer. Memory is tight: run one bot simulation at a time, and close browser tabs and servers you no longer need.
