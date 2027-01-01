/* Le doigt : un seul à la fois, suivi jusqu'au bout même s'il quitte la zone. Là où l'on ne fait que toucher, deux pouces peuvent jouer ensemble. */
export type Doigt = {
  debut?: (x: number, y: number) => void;
  bouge?: (x: number, y: number) => void;
  fin?: (x: number, y: number) => void;
  /** Chaque toucher compte, même si un autre doigt est encore posé. */
  ensemble?: boolean;
};
export function ecoute(e: HTMLElement, a: () => Doigt | null) {
  let id = -1,
    x = 0,
    y = 0;
  const ou = (v: PointerEvent) => {
    const r = e.getBoundingClientRect();
    x = v.clientX - r.left;
    y = v.clientY - r.top;
  };
  e.addEventListener('pointerdown', (v) => {
    if (id !== -1) {
      const d = a();
      if (!d?.ensemble) return;
      const r = e.getBoundingClientRect();
      v.preventDefault();
      d.debut?.(v.clientX - r.left, v.clientY - r.top);
      return;
    }
    id = v.pointerId;
    try {
      e.setPointerCapture(id);
    } catch {
      /* le doigt est déjà parti */
    }
    ou(v);
    v.preventDefault();
    a()?.debut?.(x, y);
  });
  e.addEventListener('pointermove', (v) => {
    if (v.pointerId !== id) return;
    ou(v);
    a()?.bouge?.(x, y);
  });
  const fin = (v: PointerEvent) => {
    if (v.pointerId !== id) return;
    id = -1;
    if (v.type !== 'pointercancel') ou(v);
    a()?.fin?.(x, y);
  };
  e.addEventListener('pointerup', fin);
  e.addEventListener('pointercancel', fin);
  // ni loupe, ni menu, ni défilement
  for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick'])
    document.addEventListener(n, (v) => (v.target as HTMLElement).closest?.('button,a,input,.page') || v.preventDefault(), { passive: false });
}
/** Un petit coup dans la main, là où l'appareil le permet. */
export const tape = (ms = 8) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sans vibreur */
  }
};
