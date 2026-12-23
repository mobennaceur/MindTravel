/* Mise en scène : relie ce que le joueur demande à l'interface et ce que jouent les scènes. */
import { effect } from '@preact/signals';
import { Color, type Object3D } from 'three';
import egypte from '../../content/egypte.json';
import mondes from '../../content/mondes.json';
import { Engine, type Stage } from '../engine/core/engine.ts';
import { Input } from '../engine/core/input.ts';
import { damp } from '../engine/core/math.ts';
import { loadDetail, U } from '../engine/gfx/materials.ts';
import { sfx, unlock } from '../engine/audio/audio.ts';
import { active } from '../engine/world/walk.ts';
import {
  announce,
  closeAll,
  dial,
  dim,
  door,
  game,
  lens,
  narrate,
  once,
  setGoal,
  talk,
  top,
  tuto,
  veil,
  wait,
  claim,
  type GlassInfo,
} from '../engine/game/play.ts';
import { createProfile, edit, recover, save, settings, upToDate, world } from '../engine/game/state.ts';
import { t, tx, type Txt } from '../engine/game/i18n.ts';
import type { Look } from '../engine/char/body.ts';
import { LibraryStage } from '../worlds/library/stage.ts';
import { signFont } from '../worlds/egypt/signs.ts';
import { cmd, skip, where } from './bus.ts';
import { useEngine, Viewer } from './viewer.ts';
import type { Giza } from '../worlds/egypt/stage.ts';

const LINKS = egypte as unknown as {
  links: { a: string; b: string; r: string; t: Txt }[];
  wrong: { a: string; b: string; t: Txt }[];
};
const WORLDS = mondes as unknown as Record<string, { open: boolean; v: number; n: Txt; d: Txt }>;
const CERT = ['#6f7683', '#4fb7c5', '#f2b441', '#b48cff', '#e98fb0', '#ff5a4d'];
const CERT_ALT = ['#6f7683', '#6fc8ff', '#ffd23f', '#9c7bff', '#f7f7f7', '#ff7a2f'];

export class Director {
  g: Engine;
  input: Input;
  lib!: LibraryStage;
  giza: Giza | null = null;
  viewer: Viewer;
  private viewing = false;
  private busy = false;
  private lensOn = 0;
  private bake: Uint8Array | null = null;

  constructor(canvas: HTMLCanvasElement, light = false) {
    this.g = new Engine(canvas, light);
    this.input = new Input(this.g);
    this.viewer = new Viewer(this.g);
    useEngine(this.g);
    this.input.act = () => {
      if (dial.value && !dial.value.choices) return;
      cmd.act();
    };
    this.g.onFrame.push((dt) => this.lensFrame(dt));
    effect(() => {
      const p = top.value;
      this.g.paused = !!p && p.n !== 'objet';
      if (p) this.input.reset();
    });
    effect(() => {
      const l = settings.value.colors ? CERT_ALT : CERT;
      U.uCert.value.forEach((c: Color, i: number) => c.set(l[i]!));
    });
    this.wire();
  }

  async boot() {
    const light = fetch('data/gizeh.ao')
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (b ? new Uint8Array(b) : null))
      .catch(() => null);
    const fonts = Promise.allSettled([
      document.fonts.load('20px Glyphic', 'Aé'),
      document.fonts.load('17px Atkinson', 'Aé'),
      signFont(),
    ]); // une police absente ne doit pas empêcher de jouer
    await Promise.all([loadDetail('tex/detail.webp').catch(() => loadDetail('tex/detail.webp')), fonts, recover()]);
    this.bake = await light;
    this.lib = new LibraryStage(this.g, this.input);
    await this.g.show(this.lib);
    this.lib.setMode('titre');
    this.g.draw();
    this.g.start();
    where.value = 'titre';
    veil.value = false;
  }

  /** Une transition à la fois : un double toucher ne lance pas deux voyages. */
  private once(fn: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    void fn()
      .catch((e) => console.error(e))
      .finally(() => {
        this.busy = false;
      });
  }

  private wire() {
    cmd.begin = () => this.once(() => this.opening());
    cmd.resume = () =>
      this.once(async () => {
        unlock();
        if (save.value?.seen.lieu === 1) await this.toGiza();
        else await this.toLibrary();
      });
    cmd.preview = (o) => {
      const { look, tab } = o as { look: Look; tab: number };
      this.lib.dress(look, tab);
    };
    cmd.create = (name, look, outfit, gear) =>
      this.once(async () => {
        createProfile(name, look as Look, { outfit, gear, intro: true });
        await this.toLibrary(true);
      });
    cmd.travel = (id) =>
      this.once(async () => {
        if (WORLDS[id]?.open) await this.toGiza();
      });
    cmd.home = () => this.once(() => this.toLibrary());
    cmd.title = () => this.once(() => this.toTitle());
    cmd.act = () => {
      const a = active.value,
        s = this.walker();
      if (a && s) s.use(a);
    };
    cmd.guide = () => {
      if (where.value === 'gizeh') this.giza?.showWay();
    };
    cmd.lens = () => this.openLens();
    cmd.lensMove = (x, y) => this.moveLens(x, y);
    cmd.lensTake = () => this.takeLens();
    cmd.lensProof = () => this.proveLens();
    cmd.lensClose = () => this.closeLens();
    cmd.view = (id) => {
      if (id?.startsWith('ana:')) {
        const g = this.giza;
        this.closeLens();
        void g?.sendHome(id.slice(4));
        return;
      }
      this.view(id);
    };
    cmd.lab = (id) => this.once(() => this.lab(id));
    cmd.replay = () =>
      this.once(async () => {
        const s = this.walker();
        if (!s) return;
        await new Promise<void>((ok) => {
          s.input.locked = true;
          game.value = {
            n: 'forces',
            s: {
              end: () => {
                game.value = null;
                s.input.locked = false;
                ok();
              },
            },
          };
        });
      });
    cmd.link = (a, b) => this.link(a, b);
    cmd.sketch = (c) => this.giza?.sketch(c) ?? '';
  }
  private walker() {
    return where.value === 'gizeh' ? this.giza : where.value === 'biblio' ? this.lib : null;
  }

  /* ---- passages d'un lieu à l'autre ---- */
  private async opening() {
    unlock();
    closeAll();
    where.value = 'vide';
    setGoal(null);
    let cut = false;
    skip.value = () => {
      cut = true;
    };
    if (this.g.stage !== this.lib) {
      dim.value = true;
      await wait(0.4);
      this.leaveGiza();
      await this.g.show(this.lib);
      dim.value = false;
    }
    this.lib.setMode('intro');
    await wait(cut ? 0 : 1.1);
    if (!cut) await narrate('intro', true, () => cut);
    while (!cut && this.lib.introT < 1) await wait(0.08);
    skip.value = null;
    dim.value = true;
    await wait(0.38);
    this.lib.setMode('creer');
    where.value = 'creer';
    void wait(0.1).then(() => {
      dim.value = false;
    });
  }
  private async doors(title: string, text: string, fn: () => Promise<void>) {
    this.input.locked = true;
    sfx('porte', { v: 0.5, wet: 0.4 });
    door.value = { shut: true, t: title, x: text };
    await wait(settings.value.calm ? 0.2 : 1.5);
    await fn();
    this.g.draw();
    await wait(0.25);
    sfx('porte', { v: 0.4, wet: 0.4, r: 1.1 });
    door.value = { shut: false, t: title, x: text };
    await wait(settings.value.calm ? 0.05 : 1.05);
    door.value = null;
  }
  private async toLibrary(first = false) {
    closeAll();
    this.closeLens();
    const go = async () => {
      where.value = 'vide';
      this.leaveGiza();
      if (this.g.stage !== this.lib) await this.g.show(this.lib);
      else this.lib.enter();
      this.lib.start(first);
      where.value = 'biblio';
      edit((s) => {
        s.seen.lieu = 0;
      }, true);
    };
    if (this.giza) await this.doors(t('m_biblio'), '', go);
    else {
      dim.value = true;
      await wait(0.4);
      await go();
      await wait(0.1);
      dim.value = false;
    }
    this.input.locked = false;
    void this.welcome(first);
  }
  private async toGiza() {
    closeAll();
    this.closeLens();
    const m = WORLDS.egypte!;
    await this.doors(tx(m.n), tx(m.d), async () => {
      where.value = 'vide';
      this.lib.exit();
      this.leaveGiza();
      const { Giza } = await import('../worlds/egypt/stage.ts');
      save.value = upToDate(save.value!, 'egypte', m.v);
      const g = new Giza(this.g, this.input, this.bake);
      this.giza = g;
      await this.g.show(g);
      where.value = 'gizeh';
      g.begin(!world().mission);
      edit((s) => {
        s.seen.lieu = 1;
      }, true);
    });
    this.input.locked = false;
  }
  private async toTitle() {
    closeAll();
    this.closeLens();
    where.value = 'vide';
    dim.value = true;
    await wait(0.4);
    this.leaveGiza();
    if (this.g.stage !== this.lib) await this.g.show(this.lib);
    setGoal(null);
    this.lib.setMode('titre');
    where.value = 'titre';
    dim.value = false;
  }
  /** Quitte Gizeh et rend sa mémoire graphique. Les textures communes restent. */
  private leaveGiza() {
    const g = this.giza;
    if (!g) return;
    this.giza = null;
    if (this.viewing) this.view(null);
    g.exit();
    free(g.scene);
    g.sun.shadow.map?.dispose();
  }

  /* ---- premiers pas et retours ---- */
  private async welcome(first: boolean) {
    const l = this.lib,
      here = () => where.value === 'biblio' && this.g.stage === l && !l.dead;
    if (!here()) return;
    if (first || !save.value?.seen.hub) {
      edit((s) => {
        s.seen.hub = 1;
      });
      l.input.locked = true;
      await wait(0.7);
      await talk('hub_1');
      if (!here()) return;
      l.input.locked = false;
      await this.teach(here);
      return;
    }
    const d = world().done;
    for (const [m, k] of [
      ['m3', '3'],
      ['m2', '2'],
      ['m1', '1'],
    ] as const)
      if (d.includes(m) && once('back' + k)) {
        l.input.locked = true;
        await wait(0.8);
        await talk('hub_back' + k);
        l.input.locked = false;
        break;
      }
  }
  /** Apprend à marcher et à regarder, en laissant faire. */
  private async teach(here: () => boolean) {
    const m = this.lib.me.position.clone(),
      S = settings.value,
      y0 = this.lib.yaw;
    tuto.value = t(S.simple ? 'tuto_marche_s' : 'tuto_marche');
    for (let i = 0; i < 240 && here() && this.lib.me.position.distanceTo(m) < 1.6; i++) await wait(0.1);
    if (here() && !S.simple) {
      tuto.value = t('tuto_cam');
      for (let i = 0; i < 80 && here() && Math.abs(this.lib.yaw - y0) < 0.5; i++) await wait(0.1);
    }
    if (here()) {
      tuto.value = t('tuto_porte');
      await wait(5);
    }
    tuto.value = null;
  }

  /* ---- Lentille ---- */
  private openLens() {
    const g = this.giza;
    if (!g || lens.value || where.value !== 'gizeh' || game.value || dial.value) return;
    if (g.staged) {
      // la caméra revient d'un dialogue : la demande attend qu'elle soit en place
      if (!g.input.locked)
        void g
          .until(() => !g.staged)
          .then(() => !g.input.locked && this.openLens())
          .catch(() => {});
      return;
    }
    this.input.reset();
    this.input.locked = true;
    g.goal = null;
    g.ghost = g.eye = true;
    g.pitch = 0.03;
    const r = Math.min(this.g.w, this.g.h) * 0.29;
    lens.value = { x: this.g.w / 2, y: this.g.h * (this.g.h > this.g.w ? 0.4 : 0.46), r, hit: null, card: null };
    sfx('lentille', { v: 0.32, wet: 0.3 });
    if (once('lens')) void talk('hub_lens');
  }
  private moveLens(x: number, y: number) {
    const l = lens.value;
    if (!l || dial.value) return;
    const c = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    lens.value = { ...l, x: c(x, 20, this.g.w - 20), y: c(y, 40, this.g.h - 60), card: null };
  }
  private takeLens() {
    const l = lens.value,
      g = this.giza;
    if (!l || !g || dial.value) return;
    if (l.card) {
      this.note(l.card);
      lens.value = { ...l, card: null, hit: null };
      return;
    }
    const hit = g.aimLens(l.x, l.y, l.r);
    if (hit) {
      sfx('indice', { v: 0.3 });
      lens.value = { ...l, hit, card: hit };
    }
  }
  /** Le joueur affirme que ce qu'il voit contredit la phrase en cours. */
  private proveLens() {
    const l = lens.value,
      c = claim.value;
    if (!l?.card || !c) return;
    if (c.hit.includes(l.card.id)) {
      this.closeLens();
      claim.value = { ...c, ok: true };
      return;
    }
    sfx('non', { v: 0.3 });
    announce('guide', c.hint, t('preuve_non'));
    lens.value = { ...l, card: null, hit: null };
  }
  private note(i: GlassInfo) {
    const g = this.giza!;
    if (i.tr && !i.known) {
      edit((s) => {
        s.worlds.egypte!.flags[i.id] = 1;
      }, true);
      g.regoal();
      announce('ok', i.t);
      sfx('indice', { v: 0.4 });
    }
    g.learnFrom(i);
  }
  private closeLens() {
    if (!lens.value) return;
    lens.value = null;
    this.input.locked = false;
    const g = this.giza;
    if (g) {
      g.ghost = g.eye = false;
      g.pitch = Math.max(0.06, Math.min(0.4, g.pitch));
      g.me.rotation.y = g.yaw + Math.PI;
    }
    sfx('lentille', { v: 0.18, r: 0.8 });
  }
  private lensFrame(dt: number) {
    const l = lens.value,
      u = U.uLens.value,
      d = this.g.r.getPixelRatio();
    this.lensOn = l ? damp(this.lensOn, 1, 12, dt) : 0;
    if (l) {
      u.set(l.x * d, (this.g.h - l.y) * d, l.r * d, this.lensOn);
      if (!l.card && !dial.value) {
        this.pan(l.x / this.g.w, l.y / this.g.h, dt);
        const h = this.giza?.aimLens(l.x, l.y, l.r) ?? null;
        if (h?.id !== l.hit?.id) lens.value = { ...l, hit: h };
      }
    } else u.w = 0;
  }

  /** Près d'un bord de l'écran, la Lentille entraîne le regard. */
  private pan(x: number, y: number, dt: number) {
    const g = this.giza;
    if (!g) return;
    const k = (v: number, m: number) => Math.sign(v) * Math.max(0, (Math.abs(v) - m) / (1 - m));
    g.yaw -= k(x * 2 - 1, 0.55) * 1.7 * dt;
    g.pitch = Math.max(-0.8, Math.min(0.9, g.pitch + k(y * 2 - 1, 0.6) * 1.0 * dt));
  }

  /* ---- objets et expériences ---- */
  private view(id: string | null) {
    if (id) {
      this.viewer.set(id);
      this.viewer.lift = this.g.h > this.g.w ? 0.17 : 0;
      if (!this.viewing) {
        this.viewing = true;
        void this.g.sub(this.viewer);
      }
    } else if (this.viewing) {
      this.viewing = false;
      this.g.unsub();
      this.viewer.clean();
    }
  }
  private async lab(id: string) {
    const s = this.walker();
    if (!s) return;
    s.input.locked = true;
    dim.value = true;
    await wait(0.38);
    const make: Record<string, () => Promise<(end: (ok: boolean) => void) => Stage>> = {
      sable: async () => {
        const m = await import('../worlds/egypt/games/sable.ts');
        return (e) => new m.SandLab(this.g, true, e);
      },
      levier: async () => {
        const m = await import('../worlds/egypt/games/levier.ts');
        return (e) => new m.LeverLab(this.g, true, e);
      },
      charge: async () => {
        const m = await import('../worlds/egypt/games/charge.ts');
        return (e) => new m.LoadLab(this.g, true, e);
      },
    };
    const mk = await make[id]!();
    await new Promise<void>((ok) => {
      let over = false;
      void this.g
        .sub(
          mk(() => {
            if (over) return;
            over = true;
            dim.value = true;
            void wait(0.38).then(() => {
              this.g.unsub();
              dim.value = false;
              s.input.locked = false;
              ok();
            });
          }),
        )
        .then(() => {
          dim.value = false;
        });
    });
  }

  /** Le joueur relie deux indices : renvoie ce que ce lien apprend, juste ou non. */
  private link(a: string, b: string) {
    const same = (l: { a: string; b: string }) => (l.a === a && l.b === b) || (l.a === b && l.b === a),
      ok = LINKS.links.find(same);
    if (ok) {
      sfx('etoile', { v: 0.35 });
      edit((s) => {
        s.worlds.egypte!.flags['l:' + ok.r] = 1;
      }, true);
      return tx(ok.t);
    }
    sfx('non', { v: 0.3 });
    const w = LINKS.wrong.find(same);
    return w ? tx(w.t) : null;
  }
}
/** Libère la mémoire graphique d'une scène entière. */
export function free(root: Object3D) {
  root.traverse((o) => {
    const m = o as unknown as { geometry?: { dispose(): void }; skeleton?: { dispose(): void } };
    m.geometry?.dispose();
    m.skeleton?.dispose();
  });
}
