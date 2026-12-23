/* Habitants de Gizeh : apparence, place, activité. */
import egypte from '../../../content/egypte.json';
import people from '../../../content/people.json';
import * as A from '../../engine/char/anim.ts';
import type { Look } from '../../engine/char/body.ts';
import type { Pose } from '../../engine/char/rig.ts';
import type { NpcSpec } from '../../engine/world/walk.ts';
import type { Txt } from '../../engine/game/i18n.ts';
import type { Person } from '../../engine/char/person.ts';
const BK = (egypte as unknown as { barks: Record<string, Txt[]> }).barks, P = people as unknown as Record<string, { n: Txt }>;
const SK = ['#80523a', '#6f4630', '#8d5f43', '#5e3b28', '#96694b', '#754a33'];
const man = (i: number, o: Partial<Look> = {}): Look => ({ sex: 'm', skin: SK[i % 6]!, hair: (['rase', 'court', 'bandeau', 'rase', 'court', 'bonnet'] as const)[i % 6]!, top: 'nu', bottom: 'pagne', bottomColor: ['#ece0c6', '#e3d3b0', '#f1e8d4', '#d8c69c'][i % 4]!, shoes: 'nus', kohl: 0.8, build: [0.3, 0.1, 0.5, -0.1, 0.2, 0.4][i % 6]!, accent: '#e8dcc0', ...o });
const woman = (i: number, o: Partial<Look> = {}): Look => ({ sex: 'f', skin: SK[(i * 5 + 1) % 6]!, hair: (['long', 'perruque_longue', 'tresses', 'long'] as const)[i % 4]!, top: 'robe', bottom: 'robe', bottomColor: ['#ece2cc', '#e2d2ae', '#f0e6d2', '#d9b98a'][i % 4]!, accent: ['#d8c69c', '#2a7f86', '#b9573a', '#c9a45a'][i % 4]!, shoes: 'nus', kohl: 1, ...o });
const idle = (k: number) => (p: Pose, t: number) => { A.idle(p, t, k); }, squat = (k: number) => (p: Pose, t: number) => { A.squat(p, t, k); };
export const chiselTicks: { at: Person; hit: boolean }[] = [];
const mason = (k: number) => (p: Pose, t: number, me: Person) => { const h = A.chisel(p, t, k), c = chiselTicks.find((q) => q.at === me) ?? (chiselTicks.push({ at: me, hit: false }), chiselTicks[chiselTicks.length - 1]!); if (h) c.hit = true; };
export const CAST: NpcSpec[] = [
  { id: 'kai', name: P.kai!.n, face: 256, look: { ...man(2), hair: 'perruque', beard: 'bouc', bottom: 'pagne_long', bottomColor: '#f3ead6', collar: true, shoes: 'sandales', build: 0.2, skin: '#7a4d35' }, x: -34.6, z: -10.6, ry: 2.6, act: idle(1) },
  { id: 'ipi', name: P.ipi!.n, face: 256, look: { ...man(0), hair: 'bandeau', accent: '#b5452c', build: 1, beard: 'courte', skin: '#6a422d', height: 1.05 }, x: -38.4, z: -17.3, ry: 0.5, act: idle(2) },
  { id: 'hesy', name: P.hesy!.n, face: 256, look: { ...man(3), age: 'enfant', hair: 'meche', skin: '#7b5036' }, x: -20.3, z: 19.35, ry: 2.3, act: (p, t) => { A.sleep(p, t); }, curious: false },
  { id: 'khenout', name: P.khenout!.n, face: 256, look: woman(0, { hair: 'foulard', accent: '#c9573f', skin: '#8a5c41' }), x: -42.6, z: 5.5, ry: -0.4, act: (p, t) => { A.knead(p, t); }, barks: BK.marchands },
  { id: 'tepi', name: P.tepi!.n, face: 256, look: man(4, { hair: 'court', build: 0.6 }), x: -37.7, z: -34.55, ry: 0.1, act: mason(0), barks: BK.tailleurs, curious: false },
  { id: 'tailleur2', look: man(1), x: -46.2, z: -32.85, ry: -0.15, act: mason(0.37), barks: BK.tailleurs, curious: false }, { id: 'tailleur3', look: man(5), x: -41.0, z: -29.55, ry: -0.4, act: mason(0.7), curious: false },
  { id: 'dedi', name: P.dedi!.n, face: 256, look: { ...man(2), age: 'ancien', hair: 'court', hairColor: '#b9b3aa', bottom: 'pagne_long', top: 'echarpe', topColor: '#f1e8d5', beard: 'aucune', shoes: 'nus', build: -0.3, skin: '#80563e' }, x: -7.1, z: -20.6, ry: 0.15, act: (p, t) => { A.scribe(p, t); } },
  { id: 'merer', name: P.merer!.n, face: 256, look: { ...man(1), hair: 'perruque', bottom: 'pagne_long', bottomColor: '#f0e6cf', accent: '#2b5fa0', shoes: 'sandales', beard: 'aucune', build: 0.4, skin: '#6d4530' }, x: 2.6, z: -7.6, ry: -1.9, act: idle(4) },
  { id: 'ouni', name: P.ouni!.n, face: 256, look: man(3, { hair: 'rase', build: 0.7, beard: 'courte' }), x: 2.7, z: -22.8, ry: -0.7, act: mason(0.2), barks: BK.bateliers },
  { id: 'nofret', name: P.nofret!.n, face: 256, look: woman(1, { hair: 'perruque_longue', collar: true, skin: '#946a4c' }), x: -12.7, z: -5.95, ry: 0.05, act: squat(1), barks: BK.marchands },
  { id: 'mehi', name: P.mehi!.n, face: 256, look: man(5, { hair: 'bonnet' }), x: -7.2, z: -5.75, ry: 0, act: squat(2), barks: BK.marchands }, { id: 'iti', name: P.iti!.n, face: 256, look: woman(2, { hair: 'tresses' }), x: -26.7, z: -5.65, ry: 0, act: squat(3), barks: BK.marchands }, { id: 'sabou', name: P.sabou!.n, face: 256, look: man(2, { hair: 'court', beard: 'courte', bottomColor: '#a98a5c', build: 0.8 }), x: -31.5, z: 5.85, ry: Math.PI, act: squat(4) },
  { id: 'boulangere', look: woman(3), x: -9.2, z: 5.75, ry: Math.PI, act: squat(5), barks: BK.marchands }, { id: 'potier', look: man(0, { age: 'ancien', hair: 'rase' }), x: -15.5, z: 5.95, ry: Math.PI, act: squat(6), barks: BK.marchands },
  { id: 'porteur1', look: man(1, { build: 0.5 }), x: -8, z: 1.4, ry: -1.5, path: [[-20, 1.2], [-21, 14], [-21, 27], [-37, 28.6, 3], [-21, 27.6], [-21.4, 12], [-18, 0.4], [-2.6, -0.6], [2.4, -4.6, 2], [-3.4, 1.4]], walkAs: A.carryJar, speed: 1.1, barks: BK.porteurs, act: (p) => { A.carryJar(p, 0, 0); } },
  { id: 'porteur2', look: man(4), x: -30, z: 1, ry: 0, path: [[-30, 1.2], [-41.5, 1.4, 2.5], [-33, -1], [-14, -1.4], [-1.2, -4], [-1, -14, 2], [-1.4, -3], [-16, 0.6]], walkAs: A.carryHead, speed: 1.05, barks: BK.porteurs, act: (p) => { A.carryHead(p, 0, 0); } },
  { id: 'passante1', look: woman(1), x: -10, z: 0, ry: 0, path: [[-11, -2.6, 5], [-24, -2.4, 4], [-25.8, 1.2], [-13.6, 2.6, 5], [-5, 1.6]], barks: BK.passants }, { id: 'passante2', look: woman(2, { hair: 'long', bottomColor: '#d3b98a' }), x: -20, z: 20, ry: 0, path: [[-20.6, 30.5, 2], [-21.4, 15.6], [-17, 2.7, 5], [-21, 14.8]], walkAs: A.carryHead, act: (p) => { A.carryHead(p, 0, 0); }, barks: BK.passants },
  { id: 'notable', look: { ...man(3), hair: 'perruque', bottom: 'pagne_long', collar: true, shoes: 'sandales', age: 'ancien', build: 0.9 }, x: -4, z: 8, ry: 0, path: [[-2.4, 9, 3], [-2, -10, 5], [-3, -19.6, 6], [-1.6, -2]], speed: 0.8, barks: BK.passants },
  { id: 'enfant1', look: { ...man(1), age: 'enfant', hair: 'meche' }, x: -20, z: 9, ry: 0, path: [[-19.6, 3], [-22.6, 9.6], [-21, 16.2], [-23, 7.4], [-24.6, 1.8], [-20, 0.8]], speed: 2.7, barks: BK.enfants, walkAs: (p, ph) => A.gait(p, ph * 0.75, 0.8, 1) }, { id: 'enfant2', look: { ...woman(0), age: 'enfant', hair: 'tresses', top: 'robe', bottom: 'robe' }, x: -22, z: 12, ry: 0, path: [[-21, 0.9], [-19.8, 4.4], [-22.2, 10.6], [-20.6, 17.4], [-23.4, 8.6], [-24.4, 2.6]], speed: 2.6, walkAs: (p, ph) => A.gait(p, ph * 0.75, 0.8, 1) },
  { id: 'batelier1', look: man(0, { hair: 'bandeau' }), x: 3.9, z: -12.2, ry: 1.5, act: idle(7), barks: BK.bateliers }, { id: 'batelier2', look: man(4), x: 3.6, z: -2.4, ry: 1.2, act: (p, t) => { A.talk(p, t, 3); }, barks: BK.bateliers }, { id: 'batelier3', look: man(2, { hair: 'rase' }), x: 2.6, z: -1.6, ry: 2.4, act: (p, t) => { A.talk(p, t, 9); } },
];
