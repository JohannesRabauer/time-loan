// What is in the bank: things that age, terms, accounts, floors.
// need: years until a thing gives in. prop: harmless. intro: gets a short introduction when first met.
export const DEF = {
  clerk: { r: 14, need: 12, fire: 2.7 },
  safe: { r: 19, need: 25, fire: 3, intro: true },
  glass: { r: 16, need: 15, full: 60, intro: true },
  mini: { r: 10, need: 6, fire: 2.3 },
  moth: { r: 7, need: 3, intro: true },
  egg: { r: 13, need: 40, prop: true, intro: true },
  cuckoo: { r: 13, need: 18 },
  notary: { r: 15, need: 20, fire: 3.4, intro: true },
  restorer: { r: 13, need: 15, intro: true },
  tower: { r: 40, hp: 400, boss: true, intro: true },
  director: { r: 27, hp: 850, boss: true, intro: true },
  manager: { r: 20, hp: 180, boss: true, intro: true },
  seed: { r: 9, need: 10, prop: true },
  tree: { r: 30, need: 12, prop: true },
  wall: { r: 21, need: 25, prop: true },
};

// slow: speed of the world while borrowing. due: seconds until payday. k: interest. base: years you start with.
export const ACCOUNTS = {
  giro: { lives: 3, slow: 0.22, due: 2.5, k: 1.15, base: 4, bonus: 1 },
  dispo: { lives: 3, slow: 0.3, due: 1.4, k: 1.3, base: 22, bonus: 1 },
  spar: { lives: 2, slow: 0.05, due: 3.4, k: 0.82, base: 4, bonus: 1.2 },
  zocker: { lives: 3, slow: 1, due: 2, k: 1.7, base: 8, bonus: 1.6 },
  duel: { lives: 3, slow: 0.3, due: 2.2, k: 1.15, base: 4, bonus: 1 },
};
export const ACCOUNT_IDS = ['giro', 'dispo', 'spar', 'zocker'];

export const TERMS = {
  grace: { max: 2 }, compound: { max: 2 }, parts: { max: 1 }, chain: { max: 1 }, bounce: { max: 2 }, reserve: { max: 2 }, punctual: { max: 1 },
  switch: { max: 1 }, inkasso: { max: 1 }, garden: { max: 1 }, sprint: { max: 1 }, second: { max: 1 }, cover: { max: 1 },
};
export const BASE_TERMS = ['grace', 'compound', 'bounce', 'reserve', 'chain', 'cover', 'punctual'];
export const TERM_IDS = Object.keys(TERMS);

export const LAST_FLOOR = 6;
export const FLOORS = [
  [['clerk', 'clerk'], ['clerk', 'clerk', 'clerk', 'seed'], ['safe', 'clerk'], ['safe', 'clerk', 'clerk', 'clerk']],
  [['glass', 'clerk'], ['glass', 'clerk', 'clerk', 'safe'], ['moths', 'clerk'], ['safe', 'glass', 'glass', 'moths']],
  [['egg', 'clerk', 'clerk', 'clerk'], ['egg', 'glass', 'moths', 'safe'], ['tower']],
  [['notary', 'clerk', 'clerk'], ['notary', 'safe', 'clerk', 'clerk', 'glass'], ['egg', 'glass', 'notary', 'moths'], ['moths', 'moths', 'safe', 'safe', 'notary']],
  [['restorer', 'safe', 'seed', 'clerk'], ['clerk', 'clerk', 'clerk', 'clerk', 'clerk', 'restorer'], ['glass', 'glass', 'egg', 'egg', 'notary'], ['safe', 'safe', 'restorer', 'moths', 'notary', 'notary']],
  [['clerk', 'clerk', 'glass', 'safe', 'notary'], ['director']],
];
export const MUTATORS = ['rush', 'short', 'double', 'swarm'];

// Branches of the bank. Each has a rule of its own that changes how you dodge or when you borrow.
// fav: staff that turns up more often. boss: who waits on floor 3 instead of the grandfather clock.
export const PLACES = {
  haupt: { fav: [] },
  dreh: { fav: ['glass', 'clerk'] },      // coins fly in curves
  tresor: { fav: ['safe', 'safe'], boss: 'manager' }, // coins bounce off the walls once
  boerse: { fav: ['moths', 'glass'], boss: 'manager' }, // boom and slump take turns
};
export const PLACE_IDS = Object.keys(PLACES);
