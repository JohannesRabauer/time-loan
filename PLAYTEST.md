# Playtest, 24 December 2026

How it was played: full runs at normal speed in headless Chrome, steered by bots of different skill through touch (two fingers and one thumb), mouse and keys, in German and English at 360x640, 390x844, 844x390 and 1440x900; whole duels; the daily loan; the director fight, the victory screen and overtime from a prepared run (the longest unprepared run in the browser ended on floor 5). The opening of one run was played move by move on decisions of my own, replaying a fixed seed. No human has played it yet.

## Found and changed

| Found | Changed |
|---|---|
| Someone who just watches would not see the twist | Every run opens with a loan that is already loaded and aimed at a crowd. It goes off by itself after 3 seconds and grows the first tree |
| That opening throw missed if you ran sideways meanwhile | It always hits now, and it does not count towards goals |
| Throwing while running away went into the wall, and most own throws missed | A chosen target stays chosen while you flee. With nothing in front, the nearest opponent behind you counts. Missing now means nothing was there, or you aimed the mouse badly |
| Tapping tiny loans outlived real play (584 s against 268 s) | Loans under 15 years cost a 0.9 s fee and do not raise the rating, and half-rusted opponents recover |
| Opponents came one by one from opposite edges, so big throws did not pay | They arrive in groups of up to three and then scatter: throw now, or hold longer for all of them |
| Trees and seeds multiplied without end | At most five at a time |
| In duels over 60 % of throws missed and everybody paid all the time | Throws bend slightly and go off when they pass close by |
| New opponents appeared on top of each other in duels | They come in side by side |
| Goal messages covered arriving opponents, hints covered the clock button | Both share one place at the bottom, beside the button |
| Trees hid the player | You are drawn above trees, and the tree turns pale |
| Debt terms together gave throws of 2,700 years, and the director fell in seconds | Growth flattens above 250 years, bosses have more years in them |
| Late overtime had five notaries aiming at once | At most two per wave |

## Numbers (bots, medians)

| | |
|---|---|
| Beginner survives | about 80 s, floor 2 |
| Beginner's first own hit | 7 s |
| Never borrowing | 90 s, floor 1, 251 points |
| Only tiny loans | about 4 min, floor 3, 4,000 points |
| Middling bot | about 4 min, 120,000 points, beats the director in 5 of 8 runs |
| Strong bot | usually over 10 min, over a million points, always ends in overtime |
| Beating the director takes | about 3 min |
| Frames | 73 to 75 per second on the test computer |

## Changed from the brief

- A throw that hits nothing is rarer than planned, because throws look for a target. The main way to end up paying is holding too long.
- Tiny loans cost a fee. That was not in the brief.
- When both players borrow, nobody has to give way: time is local and belongs to the nearest player.

## Still open

- No person has tested whether it is fun, how one thumb feels on a real phone, or how it sounds.
- The middling bot dodges better than most people will. If floors 3 to 6 turn out too hard, the numbers to turn are `pace` and `speedUp` in `rules.js`.
- Points grow steeply with the rating, so scores differ a lot between runs.
