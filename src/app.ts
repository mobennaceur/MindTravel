/* L'application : quel écran est là, quelle partie se joue, qui reçoit le doigt. */
import * as T from 'three';
import { DONS, type Don } from './jeu/dons.ts';
import { HEROS, prix, type Hero } from './jeu/heros.ts';
import {
  efface,
  noteReprise,
  reprise,
  garde,
  gardeReglages,
  NB,
  partie as sauve,
  range,
  reglages,
  suivant,
  voit,
  vu,
} from './jeu/memoire.ts';
import { NIVEAUX } from './jeu/niveaux.ts';
import { Partie, type Bilan } from './jeu/partie.ts';
import { Vitrine } from './jeu/vitrine.ts';
import { Doigt } from './moteur/doigt.ts';
import { gardien } from './moteur/gardien.ts';
import type { Vue } from './moteur/vue.ts';
import * as son from './son/son.ts';
import { dit, mot } from './ui/mots.ts';
import { Ui, type Actions, type Etat } from './ui/ui.ts';

export class App {
  readonly scene = new T.Scene();
  readonly ui: Ui;
  readonly doigt: Doigt;
  partie: Partie | null = null;
  vitrine: Vitrine | null = null;
  enPause = false;
  /** Un écran en remplace un autre : on ne touche à rien. */
  private passage = false;
  private tuto = { ami: false, frappe: 0, stele: 0, coup: false, dit: '' };
  private aNouveau: Hero | null = null;
  private apresFin: (() => void) | null = null;

  constructor(
    readonly vue: Vue,
    toile: HTMLCanvasElement,
    boite: HTMLElement,
    etat: Etat,
    private gestes: { installe(): void; maj(): void },
  ) {
    this.scene.add(vue.soleil, vue.soleil.target);
    this.ui = new Ui(boite, this.actions(), (n) => son.joue(n), etat);
    this.doigt = new Doigt(toile, document.body);
    this.doigt.premier = () => {
      son.debloque();
      this.partie?.passe();
    };
    this.doigt.coup = () => this.actions().coup('', document.body);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.partie?.etat === 'joue') this.pause();
    });
  }
  async prepare() {
    const g = gardien();
    this.scene.add(g);
    await this.vue.rendu.compileAsync(this.scene, this.vue.camera);
    this.vue.suis(0.01);
    this.vue.rendu.render(this.scene, this.vue.camera);
    // on ne le détruit pas : ses programmes servent à tout le jeu
    this.scene.remove(g);
  }
  /** Premier écran : la toute première fois, on joue tout de suite. Après une perte de la 3D, on revient au niveau en cours. */
  commence() {
    const c = reprise();
    if (c) {
      sauve.tesselles += c.tesselles;
      garde();
      this.ouvreNiveau(c.i);
    } else if (!vu('debut')) this.ouvreNiveau(0);
    else this.accueil(false);
  }
  /** La page va se relancer seule : on note le niveau et ce qui est déjà ramassé. */
  note() {
    const p = this.partie;
    if (p && (p.etat === 'joue' || p.etat === 'don' || p.etat === 'arrive')) noteReprise(p.i, p.tesselles);
  }

  // ---- écrans
  private montreVitrine(cadre: 'accueil' | 'heros', h: Hero, vivant: boolean, eveille = true) {
    this.quitteNiveau();
    this.vitrine ??= new Vitrine(this.vue, this.scene, eveille);
    const v = this.vitrine;
    v.cadre = cadre;
    v.montre();
    v.ecran();
    v.heros(h, vivant, false);
    son.musique('accueil');
    son.intensite(0.7);
  }
  accueil(eveille = true) {
    this.montreVitrine('accueil', sauve.choisi, true, eveille);
    this.ui.accueil();
    if (this.neuve_) this.ui.majPrete();
  }
  private quitteNiveau() {
    this.doigt.arrete();
    this.enPause = false;
    this.partie?.libere_();
    this.partie = null;
  }
  private ouvreNiveau(i: number) {
    this.vitrine?.cache();
    this.quitteNiveau();
    const premiere = i === 0 && !sauve.niveaux[0] && !vu('appris');
    if (premiere) this.tuto = { ami: false, frappe: 0, stele: 0, coup: false, dit: '' };
    voit('debut');
    const p = (this.partie = new Partie(
      this.vue,
      this.scene,
      i,
      sauve.choisi,
      sauve.rangs[sauve.choisi],
      {
        don: (l) => this.don(l),
        fin: (b) => this.fin(b),
        avis: (q, x) => this.avis(q, x),
        son: (n, o) => son.joue(n, o),
      },
      premiere,
    ));
    if (premiere) p.h.charge = 0.5;
    this.ui.hud(p);
    this.doigt.actif = true;
    son.musique(p.geant ? 'geant' : p.n.ere);
    son.intensite(0);
  }
  /** Le rideau de tesselles cache le changement. */
  private async vers(f: () => void) {
    if (this.passage) return;
    this.passage = true;
    this.doigt.arrete();
    await this.ui.rideau.ferme();
    f();
    // une image pour que tout soit en place avant de découvrir
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    this.passage = false;
    if (this.partie) this.doigt.actif = true;
    void this.ui.rideau.ouvre();
  }

  // ---- ce que la partie raconte
  private don(l: Don[]) {
    this.doigt.arrete();
    this.ui.dons(l, this.partie!);
    son.joue('pret');
  }
  private avis(q: string, x?: number) {
    const u = this.ui,
      p = this.partie!;
    if (q === 'blesse') u.blesse();
    else if (q === 'serie') u.annonce(mot(x === 4 ? 's4' : x === 8 ? 's8' : 's13'), 'or');
    else if (q === 'stele') u.annonce(mot('encore', x!), 'or');
    else if (q === 'grille') u.annonce(mot('ouverte'), 'or');
    else if (q === 'embuscade') u.annonce(mot('embuscade'), 'rouge_');
    else if (q === 'sonne') voit('sonne') && u.annonce(mot('sonne'), 'or');
    else if (q === 'geant') u.annonce(mot(p.n.geant === 'elephant' ? 'butElephant' : 'butChien'), 'or');
    else if (q === 'joue') !p.premiere && u.annonce(dit(p.n.nom));
    else if (q === 'gagne' || q === 'perd') {
      this.doigt.arrete();
      u.lecon(null);
      u.cacheHud();
      son.fait_silence(q === 'gagne' ? 2.2 : 4);
      if (q === 'gagne') setTimeout(() => son.phrase('gagne'), 1500);
      else setTimeout(() => p.etat === 'perd' && son.phrase('perdu'), 500);
    }
  }
  private fin(b: Bilan) {
    const n = NIVEAUX[b.niveau];
    if (b.gagne) {
      voit('appris');
      const g = range(sauve, b.niveau, b.etoiles, b.part, b.temps, b.tesselles, n.gagne);
      garde();
      this.aNouveau = g.heros;
      const dernier = b.niveau === NB - 1 && g.premiere;
      this.apresFin = () => (dernier ? this.ui.dit(mot('toutfini')) : undefined);
      this.ui.victoire(b, g);
      this.partie!.libre = this.ui.libre;
      this.partie!.tete = this.ui.tete;
      this.partie!.cote = this.ui.cote;
      son.intensite(1);
    } else {
      sauve.tesselles += b.tesselles;
      garde();
      this.ui.defaite(b, this.partie!.h.k);
    }
  }
  pause() {
    if (this.partie?.etat !== 'joue' || this.enPause) return;
    this.enPause = true;
    this.doigt.arrete();
    this.ui.pause(this.partie);
    son.musique(null);
  }
  private reprend() {
    this.enPause = false;
    this.ui.ferme();
    this.doigt.actif = true;
    const p = this.partie!;
    son.musique(p.geant ? 'geant' : p.n.ere);
  }

  // ---- ce que l'on touche
  private acts: Actions | null = null;
  actions(): Actions {
    const tete = (v: string) => v as Hero;
    return (this.acts ??= {
      jouer: (v) => void this.vers(() => this.ouvreNiveau(+v)),
      voyage: () =>
        void this.vers(() => {
          this.quitteNiveau();
          this.ui.voyage();
        }),
      niveau: (v) => {
        const i = +v;
        if (i && !sauve.niveaux[i - 1]) {
          son.joue('non');
          this.ui.dit(mot('ferme'));
        } else this.ui.niveau(i);
      },
      accueil: () => void this.vers(() => this.accueil()),
      heros: () => void this.vers(() => this.pageHeros(sauve.choisi)),
      voir: (v) => this.pageHeros(tete(v), true),
      salue: () => this.vitrine?.salue() && son.joue('reveil', { v: 0.5 }),
      choisir: (v) => {
        sauve.choisi = tete(v);
        garde();
        this.vitrine?.salue();
        son.joue('pret');
        this.ui.heros(tete(v));
      },
      monter: (v) => {
        const h = tete(v),
          c = prix(sauve.rangs[h]);
        if (sauve.tesselles < c) return;
        sauve.tesselles -= c;
        sauve.rangs[h]++;
        garde();
        son.joue('don');
        this.vitrine?.celebre();
        this.ui.heros(h);
      },
      'refus:monter': (v) => this.ui.dit(mot('manque', prix(sauve.rangs[tete(v)]) - sauve.tesselles)),
      ameliore: (v) => void this.vers(() => this.pageHeros(tete(v))),
      reglages: () => this.ui.reglages(),
      son: (_, e) => this.bascule('son', e),
      musique: (_, e) => this.bascule('musique', e),
      langue: () => {
        reglages.langue = reglages.langue === 'fr' ? 'en' : 'fr';
        document.documentElement.lang = reglages.langue;
        gardeReglages();
        if (this.ui.nom === 'accueil') this.ui.accueil();
        this.ui.reglages();
      },
      installe: () => this.gestes.installe(),
      maj: () => this.gestes.maj(),
      credits: () => this.ui.credits(),
      licences: () =>
        void fetch('licenses/tout.txt')
          .then((r) => r.text())
          .then((t) => this.ui.licences(t))
          .catch(() => {}),
      efface: () => this.ui.efface(),
      effaceOui: () =>
        void this.vers(() => {
          efface();
          this.vitrine?.heros('zaya', true, false);
          this.accueil();
        }),
      ferme: () => this.ui.ferme(),
      pause: () => this.pause(),
      reprend: () => this.reprend(),
      recommence: () => {
        const i = this.partie!.i;
        void this.vers(() => this.ouvreNiveau(i));
      },
      rejoue: () => {
        const i = this.partie!.i;
        void this.vers(() => this.ouvreNiveau(i));
      },
      quitte: () => {
        const p = this.partie;
        // ce que l'on a ramassé reste à soi, même en partant
        if (p && p.etat === 'joue') {
          sauve.tesselles += p.tesselles;
          garde();
        }
        void this.vers(() => this.accueil());
      },
      continue: () => {
        const h = this.aNouveau;
        this.aNouveau = null;
        void this.vers(() => {
          if (h) {
            this.montreVitrine('heros', h, false);
            this.vitrine!.reveille();
            this.ui.nouveau(h);
            setTimeout(() => son.joue('reveil'), 900);
          } else {
            const i = this.partie?.i ?? 0;
            this.quitteNiveau();
            this.ui.voyage(Math.min(suivant(), i + 1));
            this.apresFin?.();
          }
          this.apresFin = null;
        });
      },
      prend: (v) => {
        sauve.choisi = tete(v);
        garde();
        void this.vers(() => {
          this.quitteNiveau();
          this.ui.voyage();
        });
      },
      don: (v, e) => {
        const p = this.partie,
          d = DONS.find((x) => x.id === v);
        if (!p || !d || p.etat !== 'don' || e.parentElement?.querySelector('.prise')) return;
        for (const c of e.parentElement!.children) c.classList.add(c === e ? 'prise' : 'laisse');
        setTimeout(() => {
          this.ui.ferme();
          p.choisit(d);
          if (!this.enPause) this.doigt.actif = true;
        }, 300);
      },
      coup: () => {
        const p = this.partie;
        if (!p || this.enPause) return;
        if (p.h.lance(p)) {
          this.tuto.coup = true;
          voit('coup');
        } else if (p.etat === 'joue') son.joue('non', { v: 0.4 });
      },
    });
  }
  private bascule(q: 'son' | 'musique', e: HTMLElement) {
    reglages[q] = !reglages[q];
    gardeReglages();
    son.regle();
    void e;
    if (this.enPause) this.ui.pause(this.partie!);
    else this.ui.reglages();
    if (reglages[q]) son.joue('bouton');
  }
  private pageHeros(h: Hero, saute = false) {
    if (saute) {
      this.vitrine!.heros(h, sauve.rangs[h] > 0);
      son.joue('atterrit', { v: 0.4 });
    } else this.montreVitrine('heros', h, sauve.rangs[h] > 0);
    this.ui.heros(h);
  }

  private neuve_ = false;
  /** Une nouvelle version attend. On ne la propose jamais en pleine partie. */
  neuve() {
    this.neuve_ = true;
    if (!this.partie) this.ui.majPrete();
  }
  // ---- l'image
  /** Le premier niveau apprend à jouer sans page d'explication : un geste montré, une phrase, au moment utile. */
  private apprend(p: Partie) {
    const t = this.tuto,
      h = p.h,
      montre = (k: string, s: string | null, c = '') => {
        if (t.dit === k) return;
        t.dit = k;
        this.ui.lecon(s, c);
      };
    if (p.etat !== 'joue') return montre('', null);
    p.veutRalenti = 1;
    if (p.chemine < 2.4) return montre('glisse', mot('glisse'), 'glisse');
    const pres = p.ternes.filter((m) => Math.hypot(m.x - h.x, m.z - h.z) < 8).length;
    if (h.charge >= 1 && !t.coup && (pres || p.steles.some((s) => s.eveil && Math.hypot(s.x - h.x, s.z - h.z) < 7))) {
      p.veutRalenti = 0.12;
      return montre('coup', mot('appuie'), 'appuie');
    }
    if (pres && t.frappe < 3) {
      t.frappe += 1 / 60;
      return montre('frappe', mot('frappe', HEROS[h.k].nom));
    }
    if (p.allies.some((a) => !a.libre && Math.hypot(a.x - h.x, a.z - h.z) < 5) && !pres)
      return montre('ami', mot('reste'));
    if (p.steles.some((s) => s.eveil && !s.mort) && t.stele < 3) {
      t.stele += 1 / 60;
      return montre('stele', mot('brise'));
    }
    montre('', null);
  }
  avance(dt: number) {
    const p = this.partie;
    if (p) {
      if (this.enPause) return;
      p.avance(dt, this.doigt.x, this.doigt.z);
      if (p.premiere) this.apprend(p);
      if (p.etat !== 'fini') this.ui.image(p);
      if (p.etat === 'joue') son.intensite(p.geant ? 0.3 + (1 - p.geant.vie / p.geant.vieMax) * 0.7 : p.part * 1.25);
    } else if (this.vitrine && this.ui.nom !== 'voyage') this.vitrine.avance(dt);
  }
  /** La carte couvre tout : inutile de dessiner la 3D dessous. */
  get visible() {
    return this.ui.nom !== 'voyage';
  }
  dessine() {
    this.vue.rendu.render(this.scene, this.vue.camera);
  }
  taille() {
    this.vue.taille();
    this.partie?.ecran();
    if (this.vitrine && !this.partie) {
      this.vitrine.place();
      this.vitrine.ecran();
      this.vue.saute();
    }
  }
}
