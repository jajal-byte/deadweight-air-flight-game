// DEADWEIGHT AIR — shared configuration: the 9 unlockable aircraft, scoring,
// and every tuning constant the weight mechanic depends on. No external assets.

// Each aircraft trades empty weight against power. Heavier airframes carry more
// passengers before the stall speed climbs past what the engine can hold, but
// they turn wider and climb slower once loaded. Unlock by total rescues.
export const AIRCRAFT = [
  { name: 'Pipit-1',    emptyKg: 620,  maxSpeed: 118, stallBase: 42, climb: 26, turn: 0.85, seats: 4,  color: '#ffd23f', unlockRescues: 0 },
  { name: 'Kutilang-2', emptyKg: 700,  maxSpeed: 126, stallBase: 45, climb: 27, turn: 0.80, seats: 5,  color: '#ff8c42', unlockRescues: 2 },
  { name: 'Merpati-3',  emptyKg: 790,  maxSpeed: 132, stallBase: 47, climb: 28, turn: 0.76, seats: 6,  color: '#ef476f', unlockRescues: 4 },
  { name: 'Elang-4',    emptyKg: 880,  maxSpeed: 142, stallBase: 50, climb: 31, turn: 0.70, seats: 7,  color: '#c77dff', unlockRescues: 6 },
  { name: 'Rajawali-5', emptyKg: 980,  maxSpeed: 150, stallBase: 52, climb: 33, turn: 0.66, seats: 8,  color: '#4cc9f0', unlockRescues: 9 },
  { name: 'Garuda-6',   emptyKg: 1090, maxSpeed: 158, stallBase: 55, climb: 35, turn: 0.61, seats: 10, color: '#06d6a0', unlockRescues: 12 },
  { name: 'Cendrawasih-7', emptyKg: 1210, maxSpeed: 166, stallBase: 58, climb: 37, turn: 0.56, seats: 11, color: '#f72585', unlockRescues: 16 },
  { name: 'Komodo-8',   emptyKg: 1360, maxSpeed: 174, stallBase: 61, climb: 39, turn: 0.51, seats: 13, color: '#90e07a', unlockRescues: 20 },
  { name: 'Naga-9',     emptyKg: 1540, maxSpeed: 186, stallBase: 65, climb: 43, turn: 0.46, seats: 16, color: '#ffffff', unlockRescues: 26 },
  { name: 'Badak-10',   emptyKg: 1720, maxSpeed: 194, stallBase: 68, climb: 45, turn: 0.42, seats: 18, color: '#ffb703', unlockRescues: 32 },
  { name: 'Kerbau-11',  emptyKg: 1920, maxSpeed: 202, stallBase: 71, climb: 47, turn: 0.38, seats: 20, color: '#8ecae6', unlockRescues: 40 },
  { name: 'Gajah-12',   emptyKg: 2150, maxSpeed: 212, stallBase: 74, climb: 50, turn: 0.34, seats: 24, color: '#e0aaff', unlockRescues: 50 },
];

export const PASSENGER_KG = 82;      // one rescued person, with their bag
export const CARGO_KG = 140;         // one cargo crate: heavier than a person
export const FUEL_KG_PER_UNIT = 2.2; // fuel is weight too; burning it helps
export const START_CARGO = 4;
export const START_FUEL = 100;
export const RESERVE_FUEL = 35;      // the F key burns this for lightness
export const TIDE_SECONDS = 420;     // runway fully drowned after this long
export const SCORE = { passenger: 1000, cargoKept: 350, cargoDropped: -250, gateThreaded: 150, smoothLanding: 500 };

export const WORLD = {
  islandCount: 32,
  gateCount: 24,
  runway: { x: 900, z: -1750, heading: 0, length: 620, width: 64 },
  start: { x: -650, z: 1500, heading: 0.25 },
  bounds: 2600,
};

export const COLOURS = {
  skyTop: '#1b2a6b', skyMid: '#7b2d8b', skyLow: '#ff7e47', sun: '#ffd23f',
  seaDeep: '#0b3d66', seaLight: '#1273a8', sand: '#f2d492', grass: '#2e9e5b',
  grassDark: '#1d7040', rock: '#6b5d4f', storm: '#14182e', gold: '#ffc300',
  ink: '#10131f', panel: 'rgba(10,14,28,0.82)', danger: '#ff3355', ok: '#2ee66b',
};
