/* Le halage : le joueur marche devant les patins et verse. Trop sec, ça freine ; trop d'eau, ça s'enfonce. Jamais d'échec : on souffle, et on reprend. */
import { Vector3 } from 'three';
import { clamp, damp, lerp } from '../../engine/core/math.ts';
import * as A from '../../engine/char/anim.ts';
import { game, sub } from '../../engine/game/play.ts';
import { loop, music, sfx } from '../../engine/audio/audio.ts';
import { CREW, MAN, pull, RAMP_SLOPE } from './physics.ts';
import { U0, type Giza } from './stage.ts';

const LEN = 60;
/** Humidité idéale : de 3 à 7 sur 10. Le sable boit plus vite en plein soleil. */
export const thirst = (u: number) => 0.9 + 0.35 * Math.sin(u * 0.21) + (u > 18 ? 0.12 : 0);
/** Rend faux si le joueur a quitté avant l'arrivée : l'étape recommence au signal. */
export async function runHaul(s: Giza): Promise<boolean> {
  const m = s.me,
    tall = () => s.g.h > s.g.w;
  let u = U0,
    v = 0,
    w = 1.2,
    on = false,
    still = 0,
    rest = 0,
    msg = 'hal_1',
    told = false,
    ph = 0,
    over = false,
    left = false;
  const drag = loop('glisse'),
    water = loop('verse');
  s.input.locked = true;
  s.playing = 'own';
  music('halage', 0.8);
  s.setHauling(true);
  s.tilt = 0;
  s.jammed = false;
  const spd = Array.from({ length: CREW }, (_, i) => ((i * 7) % 11) / 90);
  let phase = 0;
  const put = () => {
    game.value = {
      n: 'halage',
      s: {
        w,
        v,
        at: clamp((u - U0) / LEN),
        msg,
        on: (b: boolean) => {
          on = b;
        },
        quit: () => {
          left = over = true;
        },
      },
    };
  };
  put();
  let pouring = 0;
  m.play((p, tt) => {
    A.gait(p, ph, 0, clamp(v / 1.2, 0, 0.8));
    const q = pouring;
    const o = p.r.slice();
    void o;
    p.arm(1, 46 - 8 * q, 4, 62 - 22 * q, 34)
      .arm(-1, 52 + 14 * q, 6, 70 - 30 * q, 28)
      .spine(9 + 8 * q, 0, 0)
      .head(10, 0, 0);
    void tt;
  }, 0.3);
  const cam = new Vector3(),
    look = new Vector3(),
    jar = s.handJar();
  let first = true;
  const step = (dt: number) => {
    pouring = damp(pouring, on ? 1 : 0, 9, dt);
    if (on) {
      w = Math.min(10, w + dt * 3.1);
      water.set(0.28);
    } else water.set(0);
    w = Math.max(0, w - dt * (0.35 + v * thirst(u - U0) * 0.62));
    const slope = s.path(u).ramp ? RAMP_SLOPE : 0.02,
      need = pull(w, slope),
      have = CREW * MAN * (1 + 0.1 * Math.sin(phase * 6.283)) * (rest > 0 ? 0 : 1),
      a = (have - need) / 2800;
    if (rest > 0) rest -= dt;
    v = clamp(v + clamp(a, -2.2, 0.8) * dt * 1.2, 0, 1.75);
    u += v * dt;
    phase = (phase + dt * (0.18 + v * 0.48)) % 1;
    ph += (v * dt) / 1.25;
    if (v < 0.12) {
      still += dt;
      if (still > 2.6 && rest <= 0 && u > U0 + 0.5) {
        rest = 1.7;
        still = 0;
        w = 4.4;
        msg = 'hal_stop';
        sfx('choc', { v: 0.3 });
      }
    } else still = 0;
    if (s.path(u).ramp && !told) {
      told = true;
      msg = 'hal_pente';
    }
    if (rest <= 0 && msg === 'hal_stop' && v > 0.4) msg = told ? 'hal_pente' : 'hal_1';
    for (let i = 0; i < CREW; i++) s.pullers.haul.anim.setXYZW(i, phase + spd[i]! - (s.g.time % 3600) * 0.0, 0, 0, 0);
    s.pullers.haul.anim.needsUpdate = true;
    s.placeSled(u, Math.sin(phase * 6.283));
    drag.set(clamp(v * 0.32, 0, 0.55), 0.8 + v * 0.18);
    const f = s.path(u + 2.35),
      side = 0.62;
    m.position.set(f.x + Math.cos(f.a) * side, f.y, f.z - Math.sin(f.a) * side);
    m.rotation.y = f.a - 0.5;
    if (on)
      for (let i = 0; i < 3; i++) {
        const g = s.path(u + 1.9 + Math.random() * 0.7),
          k = (Math.random() - 0.5) * 1.5;
        s.dust.add({
          x: g.x + Math.cos(g.a) * k,
          y: g.y + 0.95,
          z: g.z - Math.sin(g.a) * k,
          vy: -0.8,
          g: 6,
          life: 0.42,
          size: 0.03,
          color: '#9fcbdc',
          alpha: 0.8,
        });
      }
    if (v > 0.5 && w < 3.2 && Math.random() < dt * 24) {
      const g = s.path(u + 1.2),
        k = Math.random() < 0.5 ? -0.8 : 0.8;
      s.dust.add({
        x: g.x + Math.cos(g.a) * k,
        y: g.y + 0.1,
        z: g.z - Math.sin(g.a) * k,
        vy: 0.5,
        vx: Math.random() - 0.5,
        vz: Math.random() - 0.5,
        size: 0.16,
        grow: 0.8,
        life: 1,
        color: '#d9c39a',
        alpha: 0.35,
      });
    }
    s.trail(u, w);
    const p = s.path(u),
      T = tall(),
      back = T ? 7.6 : 8.2,
      up = T ? 4.5 : 3.6,
      sd = T ? 2.4 : 3.6,
      sn = Math.sin(p.a),
      cs = Math.cos(p.a);
    cam.set(p.x - sn * back + cs * sd, p.y + up, p.z - cs * back - sn * sd);
    look.set(p.x + sn * (T ? 5 : 4), p.y + (T ? 1.5 : 1.3), p.z + cs * (T ? 5 : 4));
    void s.cut(
      first
        ? cam
        : [
            lerp(s.camera.position.x, cam.x, 1 - Math.exp(-4 * dt)),
            lerp(s.camera.position.y, cam.y, 1 - Math.exp(-4 * dt)),
            lerp(s.camera.position.z, cam.z, 1 - Math.exp(-4 * dt)),
          ],
      look,
      0,
      T ? 58 : 44,
    );
    first = false;
    put();
    if (u >= U0 + LEN) over = true;
  };
  s.onTick = step;
  try {
    await s.until(() => over);
  } finally {
    s.onTick = null;
    drag.stop();
    water.stop();
    game.value = null;
    jar();
    sub.value = null;
    s.playing = 'walk';
    music('gizeh', 1.5);
  }
  if (left) {
    await s.fade(() => {
      s.setHauling(false);
      s.placeSled(U0);
      s.warp(-34.2, -9.4, Math.PI);
      s.release(0);
    });
    s.input.locked = false;
    return false;
  }
  sfx('gagne', { v: 0.5, wet: 0.4 });
  return true;
}
