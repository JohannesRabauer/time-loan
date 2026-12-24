// node tools/places.js [runs]: how hard the branches are for the same bots.
import { play, median } from './bots.js';
import { PLACE_IDS } from '../public/js/content.js';
const n = Number(process.argv[2]) || 6;
for (const name of ['beginner', 'casual']) for (const place of PLACE_IDS) {
  const r = Array.from({ length: n }, (_, i) => play(name, 13 * (i + 1), { place, max: 420 })), m = (f) => Math.round(median(r.map(f)));
  console.log(name.padEnd(9), place.padEnd(8), `${m((g) => g.t)}s floor ${m((g) => g.floor)} max ${Math.max(...r.map((g) => g.floor))} score ${m((g) => g.score)} won ${r.filter((g) => g.won).length}`);
}
