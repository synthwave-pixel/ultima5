import { afterEach, describe, expect, it, vi } from 'vitest';

/** A page to put the banner on: elements with a class, text, hidden and attributes, and a head and a body. */
function page() {
  const made: { className: string; textContent: string; hidden: boolean }[] = [];
  const el = () => {
    const e = { className: '', textContent: '', hidden: false, setAttribute: () => {}, appendChild: () => {} };
    made.push(e);
    return e;
  };
  vi.stubGlobal('document', { createElement: el, head: { appendChild: () => {} }, body: { appendChild: () => {} } });
  return () => made.find((e) => e.className === 'u5-pad-notice')!;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

/**
 * The banner when the controller is lost (#40): said at once, and gone again a while after - a pad that sleeps after
 * idling, or one unplugged to carry on at the keyboard, is no error to keep over the game - and "Controller
 * connected." a moment when one is back.
 */
describe('the controller banner', () => {
  it('says the pad is lost, and goes after a while, the game going on', async () => {
    vi.useFakeTimers();
    const banner = page();
    const { padNotice, PAD_LOST } = await import('../src/ui/padNotice.ts');
    padNotice(true);
    expect([banner().hidden, banner().textContent]).toEqual([false, PAD_LOST]);
    vi.advanceTimersByTime(8000);
    expect(banner().hidden).toBe(false);
    vi.advanceTimersByTime(8000);
    expect(banner().hidden).toBe(true);
  });

  it('says it is back, a moment, whenever it is - and a loss after says so again', async () => {
    vi.useFakeTimers();
    const banner = page();
    const { padNotice, PAD_BACK, PAD_LOST } = await import('../src/ui/padNotice.ts');
    padNotice(true);
    padNotice(false);
    expect([banner().hidden, banner().textContent]).toEqual([false, PAD_BACK]);
    vi.advanceTimersByTime(3000);
    expect(banner().hidden).toBe(true);
    padNotice(true);
    expect([banner().hidden, banner().textContent]).toEqual([false, PAD_LOST]);
  });
});
