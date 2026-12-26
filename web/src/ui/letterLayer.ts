/**
 * letterLayer.ts
 *
 * A canvas for lettering over the game's and over the shader (shaders/overlay.ts): the fonts chosen for easy reading,
 * the runes and the story's words, whose shapes a shader that reads the picture a row of the art at a time would blur
 * (screen.ts setArtRows).
 */

export class LetterLayer {
  private readonly layer = document.createElement('canvas');
  private on = false;

  constructor(private readonly target: HTMLCanvasElement) {
    // Last in the page's box at the shader's own level (0): over the shader, under the game's effects over the canvas
    // (z-index 1: the coloured flash, the runes' glow, the Codex's stars), and never in the way of a tap.
    this.layer.style.cssText = 'position:absolute;z-index:0;pointer-events:none;display:none;';
    this.layer.setAttribute('aria-hidden', 'true');
    (target.parentElement ?? document.body).append(this.layer);
    new ResizeObserver(() => this.layout()).observe(target);
    window.addEventListener('resize', () => this.layout());
  }

  /** Shown, clear and `width` by `height` (the game canvas's own pixels), to be written on: called for each picture. */
  begin(width: number, height: number): CanvasRenderingContext2D {
    const c = this.layer;
    const ctx = c.getContext('2d')!;
    if (c.width !== width || c.height !== height) [c.width, c.height] = [width, height];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!this.on) {
      this.on = true;
      c.style.display = 'block';
      this.layout();
    }
    return ctx;
  }

  hide(): void {
    if (!this.on) return;
    this.on = false;
    this.layer.style.display = 'none';
  }

  /** Cover the game canvas exactly, on whole device pixels, as the shader does. */
  private layout(): void {
    if (!this.on) return;
    const dpr = window.devicePixelRatio || 1;
    const r = this.target.getBoundingClientRect();
    const s = this.layer.style;
    s.left = `${Math.round((r.left + window.scrollX) * dpr) / dpr}px`;
    s.top = `${Math.round((r.top + window.scrollY) * dpr) / dpr}px`;
    s.width = `${Math.round(r.width * dpr) / dpr}px`;
    s.height = `${Math.round(r.height * dpr) / dpr}px`;
  }
}
