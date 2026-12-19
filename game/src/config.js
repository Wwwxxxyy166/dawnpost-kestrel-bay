// Dawnpost tuning: aircraft limits, sortie definitions and palette.
export const VIEW = { width: 1280, height: 800, fov: 1.05 };
export const PLANE = {
  minSpeed: 24, maxSpeed: 92, cruise: 58, stallSpeed: 30,
  maxPitch: 0.52, maxRoll: 0.95, turnRate: 0.62,
  fuelBurn: 0.55, startFuel: 100,
};
export const SORTIES = [
  {
    id: 1, name: 'Sortie 1 · First Light Rings',
    brief: 'Thread 5 dawn rings over Kestrel Bay, then land on Gullstrip runway.',
    rings: 5, wind: 0, fuel: 100, par: 150,
  },
  {
    id: 2, name: 'Sortie 2 · Parcel Run',
    brief: 'Thread 7 rings between the islets. Low rings pay double — mind the masts.',
    rings: 7, wind: 2.5, fuel: 88, par: 190,
  },
  {
    id: 3, name: 'Sortie 3 · Gale Post',
    brief: '9 rings in a crosswind gale, thin fuel. Throttle discipline wins the day.',
    rings: 9, wind: 6, fuel: 76, par: 230,
  },
];
export const PALETTE = {
  skyTop: '#2b4a7a', skyMid: '#7fb2d9', horizon: '#f6c98b', sun: '#ffe9b8',
  seaDeep: '#1d5f73', seaLight: '#3f9db4', sand: '#e8d29a',
  grass: '#5f9e57', grassDry: '#9dbb63', rock: '#7a7268', snow: '#f4f7f5',
  ink: '#14202e', cream: '#fff6e3', amber: '#ffb347', coral: '#ff7a59',
  teal: '#14555a', mint: '#bfe9d9',
};
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(rad) {
  return Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360);
}
