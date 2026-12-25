# Time Loan

Dodge a hail of coins in a strange bank of time. Hold, and the world slows down, but every second is borrowed: your debt grows around you as a red, ticking seal. Let go, and you throw it. Whatever it hits pays on the spot, and decades pass for it in a second.

**Play:** https://johannesrabauer.github.io/time-loan/ (German and English, phone and desktop, one or two players)

![Time Loan: a thrown debt ages three alarm clocks by decades at once](docs/screenshots/play.webp)

<p align="center">
  <img src="docs/screenshots/menu.webp" height="200" alt="Start screen">
  <img src="docs/screenshots/two-players.webp" height="200" alt="Two players on one device">
  <img src="docs/screenshots/phone.webp" height="200" alt="On a phone, in German">
</p>

## How to play

- **Borrow and throw.** The number above you is your debt in years, the circle shows whom it will reach, and whoever will not survive it looks scared. The longer you hold, the faster it grows.
- **Payday.** The ring around you runs out. Throw in its dark last moment for 50 % more. Hold too long, or hit nothing, and you pay yourself: the world runs in fast-forward until it is settled.
- **Tiny loans** (under 15 years) cost a fee, a short wait, and do not raise your rating.
- **Points** are years times things hit times your credit rating (D to AAA, up to ×5). The rating drops when you pay, get hit or do nothing for a while.
- **Everyone ages differently.** Alarm clocks fall apart. Safes rust into a wall you can hide behind, and crack open if aged again. Hourglasses split, and their sand slows coins. Seeds grow into trees that catch coins. A cuckoo egg aged under 40 years hatches something angry, from 40 years it turns to stone. Notaries retire and leave you a heart. Restorers make your trees and walls young again.
- **Six floors**, from one minute to one century, with a grandfather clock on floor 3 and the director on floor 6. He throws debt too: hit his ball with yours and it flies back. After that comes overtime, which gets harder without end.
- **After each floor** you choose one of three clauses that change how you play this run, for example a throw that splits, a blast that jumps on, or running over opponents while you pay.
- **21 goals** unlock six more clauses, three accounts (Overdraft, Savings book, Speculator) and three branches.
- **Branches** have a rule of their own, changing staff and their own best score. Revolving door: coins fly in curves. Vault: coins bounce off the walls once. Stock exchange: boom (debt grows fast, coins fly faster, more points) and slump take turns.
- **Daily run:** one account, branch and clause per day, the same for everyone.
- **First run:** the world waits until you have borrowed and thrown once yourself.

### Two players

One arena, one device. Time belongs to whoever is nearest: each of you slows only your own half, so both can borrow at once. Throw your debt at the other, and over there time races while yours runs normally. Debts that meet in the air add up and fly at whoever owed less. Three hearts, best of three rounds.

## Controls

| | Move | Borrow and throw |
| --- | --- | --- |
| Touch | drag anywhere | hold the clock button or a second finger, let go |
| One thumb | drag | tap, press again at once and keep dragging, let go |
| Mouse | you follow the pointer | hold the button |
| Keys | WASD or arrows | hold Space (the mouse aims if you use it too) |
| Two players, keys | WASD / arrows | Space / Enter |
| Two players, touch | drag on your own half | clock button or second finger |

P pauses, M mutes, R starts again, 1 to 3 choose a clause.

## Run and test

No build step and no dependencies. Node 20 or newer is only needed for the local server and the tests.

```
npm start     # http://localhost:4179/time-loan/
npm test      # rules, words and balance (bots play whole runs)
npm run tune  # what bots of different skill make of the numbers
```

`public/` is the whole game. `js/rules.js` holds the rules without any page access, with a fixed step of 1/120 s and a seeded random generator; `js/content.js` the opponents, floors, clauses, accounts and branches; `js/i18n.js` every text. `tools/browser.js` plays the real page in headless Chrome and takes pictures. `STYLE.md`, `public/series.css` and `public/js/series.js` are shared by all ten games of the series and stay unchanged here. A push to `main` runs the tests and publishes `public/`.

---

# Time Loan (Deutsch)

Weich in einer seltsamen Zeitbank den Münzen aus. Hältst du, wird die Welt langsam, aber jede Sekunde ist nur geliehen: Deine Schulden wachsen sichtbar um dich herum. Lässt du los, wirfst du sie. Was sie treffen, zahlt sofort und altert in einer Sekunde um Jahrzehnte.

- **Zahltag:** Der Ring um dich läuft ab. Wirf im dunklen letzten Moment, dann gibt es 50 % mehr. Hältst du zu lange oder triffst nichts, zahlst du selbst, und die Welt rast.
- **Jeder altert anders:** Tresore rosten zur Mauer, Samen werden Bäume, Sanduhren teilen sich, ein Kuckucksei schlüpft unter 40 Jahren und wird ab 40 zu Stein.
- **Sechs Etagen**, zwei Bosse, danach Überstunden. Nach jeder Etage suchst du dir eine Klausel aus. 21 Ziele schalten Klauseln, Konten und drei Filialen mit eigenen Regeln frei: Drehtür, Tresorraum und Börse. Dazu kommt jeden Tag eine Tagesrunde, die für alle gleich ist.
- **Zu zweit:** Die Zeit gehört dem, der am nächsten ist. Jeder bremst nur seine Hälfte. Wirf dem anderen deine Schulden hin, dann rast bei ihm die Zeit.

**Steuerung:** Ziehen, Maus oder WASD zum Laufen. Uhr-Knopf, zweiter Finger, Maustaste oder Leertaste halten zum Leihen, loslassen zum Werfen. Mit einem Daumen: kurz tippen, sofort wieder drücken und weiterziehen. Zu zweit: WASD und Leertaste gegen Pfeile und Enter, am Touchscreen jeder auf seiner Hälfte.

**Starten:** `npm start`, dann http://localhost:4179/time-loan/ öffnen. **Testen:** `npm test`.

## Licence / Lizenz

[MIT](LICENSE) © 2026 Johannes Rabauer
