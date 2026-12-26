/**
 * pageHooks.ts
 *
 * What the game asks of the page (game.ts GameHooks): settings applied to
 * the page (scanlines, sound), the clipboard and files a saved game is
 * carried by (game/transfer.ts), the installed files forgotten, the map
 * shown. And the controllers: a gamepad, and the touch pad on a touch.
 */

import { padNotice } from './padNotice.ts';
import { storageKey } from '../brand.ts';
import { INPUT_PACES } from './holds.ts';
import type { GameCore } from '../game/gameCore.ts';
import { asPad } from '../game/input.ts';
import { learnLayout, type LayoutSource } from '../game/keyPlaces.ts';
import { LOST_FOCUS, Pad } from '../game/io.ts';
import { effectsOf, saveOptions, shaderOf, soundtrackOf, type Options } from '../game/settings.ts';
import { clearInstalled } from '../install/store.ts';
import { reportArgs, steamLaunch, steamNative } from '../install/sources.ts';
import { cloudSaves } from '../game/keyStore.ts';
import { GamepadInput, interruptedBy } from './gamepad.ts';
import { InTwos } from './inTwos.ts';
import { fieldView, nameBoxStyle, type NameBoxStyle } from './nameBox.ts';
import type { CapacitorLike } from './platform.ts';
import { menuUp } from './pageMenu.ts';
import { READS_ART_ROWS, ShaderOverlay, SHADERS } from '../shaders/index.ts';
import { ScanlineOverlay } from './scanlines.ts';
import { HEIGHT, WIDTH } from './framebuffer.ts';
import type { Screen } from './screen.ts';
import type { PcSound } from './sound.ts';
import { fullScreen } from './fullScreen.ts';
import { TouchPad } from './touch.ts';

const PAD_KEY = storageKey('touchpad');

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage refused */
  }
}

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * The page's own box, while one is up (a line of text, a dialog): a controller's A and B answer it - OK and Cancel -
 * as they answer the game's own boxes, and its other buttons are held from the game until it goes.
 */
let pageBox: ((code: number) => void) | null = null;

/** The name box's own rules, put on the page once: its buttons lit as the game's menus light their bar, and its text. */
function nameBoxRules(): void {
  if (document.getElementById('name-box-rules')) return;
  const rules = document.createElement('style');
  rules.id = 'name-box-rules';
  rules.textContent =
    '.name-box button:hover,.name-box button:focus-visible{background:#fff;color:#000;outline:none}' +
    '.name-box input::selection{background:transparent;color:transparent}' +
    '@keyframes name-box-blink{50%{opacity:0}}';
  document.head.appendChild(rules);
}

/**
 * A line of text from the device's own keyboard: a box high on the page, so a phone's keyboard coming up from the
 * bottom leaves it in sight - its field focused, which is what brings that keyboard up. Enter or OK takes it, Escape
 * or Cancel puts it by (null). The game's font has only the plain letters: anything else is left out. Dressed as the
 * title's dialogs (nameBox.ts `st`): the lettering chosen, at the game's size, in their blue frame.
 */
function textBox(title: string, value: string, max: number, st: NameBoxStyle, spin: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    nameBoxRules();
    const f = st.frame;
    const font = `${st.weight} ${st.size}px ${st.family}`;
    const back = document.createElement('div');
    back.className = 'name-box';
    back.style.cssText = `position:fixed;inset:0;z-index:30;background:rgba(0,0,0,0.6);font:${font};color:#fff;`;
    const box = document.createElement('form');
    // The title's frame: the band, a line of its light along its top and left and of its shade at its foot and right,
    // its corners rounded, the line inside it.
    const p = st.pixel;
    box.style.cssText =
      `position:absolute;left:50%;top:max(12px,6vh);transform:translateX(-50%);background:#000;` +
      `border:${st.band}px solid ${f.base};border-radius:${st.band}px;` +
      `box-shadow:${-p}px ${-p}px 0 0 ${f.light},${p}px ${p}px 0 0 ${f.shade},inset 0 0 0 ${p}px ${f.rim};` +
      `padding:${st.cell}px;width:min(94vw,${36 * st.cell}px);box-sizing:border-box;`;
    const label = document.createElement('label');
    label.textContent = title;
    label.style.cssText = `display:block;margin-bottom:${st.cell / 2}px;line-height:1.4;`;
    // The page's own field takes the typing (a phone's keyboard, a paste), its letters, selection and cursor hid; over
    // it the game's line is drawn (nameBox.ts fieldView): the letters, the selection lit from a little above them, and
    // the game's turning cursor after the name, or the page's line of one within it.
    const field = document.createElement('div');
    field.style.cssText = `position:relative;margin-top:${st.cell / 2}px;`;
    const input = document.createElement('input');
    Object.assign(input, { type: 'text', value, maxLength: max, autocomplete: 'off', spellcheck: false });
    input.setAttribute('autocapitalize', 'words');
    input.setAttribute('enterkeyhint', 'done');
    const line = `font:${font};padding:${st.cell / 4}px 0;line-height:${st.cell}px;`;
    input.style.cssText =
      `display:block;width:100%;box-sizing:border-box;${line}background:#000;color:transparent;caret-color:transparent;` +
      'border:none;outline:none;';
    const shown = document.createElement('div');
    shown.setAttribute('aria-hidden', 'true');
    shown.style.cssText = `position:absolute;inset:0;${line}white-space:pre;overflow:hidden;pointer-events:none;color:#fff;`;
    field.append(input, shown);
    label.appendChild(field);
    box.appendChild(label);
    let turn = 0;
    const draw = (): void => {
      const v = fieldView(input.value, input.selectionStart ?? 0, input.selectionEnd ?? 0, document.activeElement === input);
      shown.replaceChildren();
      shown.append(v.before);
      if (v.selected) {
        const lit = document.createElement('span');
        lit.textContent = v.selected;
        lit.style.cssText = `background:#fff;color:#000;padding-top:${st.rise}px;`;
        shown.append(lit);
      }
      const at = document.createElement('span');
      if (v.spinner && spin.length) {
        at.style.cssText =
          `display:inline-block;width:${st.cell}px;height:${st.cell}px;vertical-align:middle;` +
          `background:url(${spin[turn % spin.length]}) center/contain no-repeat;image-rendering:pixelated;`;
      } else if (v.caret) {
        at.style.cssText =
          `border-left:${Math.max(1, st.pixel / 2)}px solid #fff;margin-right:-${Math.max(1, st.pixel / 2)}px;` +
          'animation:name-box-blink 1s steps(1) infinite;';
      }
      shown.append(at, v.after);
    };
    // The game's cursor turns about nine times a second, as at its own prompts; the field is drawn again each time too,
    // and at once on any change.
    const turning = setInterval(() => {
      turn++;
      draw();
    }, 110);
    for (const e of ['input', 'keydown', 'keyup', 'mouseup', 'select', 'focus', 'blur'])
      input.addEventListener(e, () => requestAnimationFrame(draw));
    const row = document.createElement('div');
    row.style.cssText = `display:flex;gap:${st.cell}px;justify-content:flex-end;margin-top:${st.cell}px;`;
    const done = (text: string | null): void => {
      pageBox = null;
      clearInterval(turning);
      back.remove();
      resolve(text === null ? null : text.replace(/[^\x20-\x7e]/g, '').slice(0, max));
    };
    pageBox = (code) => {
      if (code === Pad.A) done(input.value);
      else if (code === Pad.B) done(null);
    };
    for (const [name, submit] of [
      ['Cancel', false],
      ['OK', true],
    ] as const) {
      const b = document.createElement('button');
      b.type = submit ? 'submit' : 'button';
      b.textContent = name;
      b.style.cssText = `font:${font};padding:${st.cell / 4}px ${st.cell / 2}px;background:#000;color:#fff;border:none;cursor:pointer;`;
      if (!submit) b.onclick = () => done(null);
      row.appendChild(b);
    }
    box.appendChild(row);
    box.onsubmit = (e) => {
      e.preventDefault();
      done(input.value);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') done(null);
    });
    back.appendChild(box);
    document.body.appendChild(back);
    input.focus();
    input.select();
    draw();
  });
}

/** A plain dialog over the game: a message, a text box to paste into (or not), and buttons. */
function dialog(message: string, paste: boolean, buttons: string[]): Promise<{ button: string; text: string }> {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.style.cssText =
      'position:fixed;inset:0;z-index:30;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;font:16px monospace;color:#fff;';
    const box = document.createElement('div');
    box.style.cssText = 'background:#000;border:2px solid #5555ff;padding:16px;max-width:90vw;width:32em;';
    const p = document.createElement('p');
    p.textContent = message;
    p.style.whiteSpace = 'pre-wrap';
    box.appendChild(p);
    let area: HTMLTextAreaElement | null = null;
    if (paste) {
      area = document.createElement('textarea');
      area.style.cssText = 'width:100%;height:8em;background:#000;color:#fff;border:1px solid #aaa;';
      box.appendChild(area);
    }
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:12px;';
    const done = (button: string): void => {
      pageBox = null;
      back.remove();
      resolve({ button, text: area?.value ?? '' });
    };
    // A: the last button, the one the dialog is for (Import); B: Cancel, or the first.
    pageBox = (code) => {
      if (code === Pad.A) done(buttons[buttons.length - 1]);
      else if (code === Pad.B) done(buttons.includes('Cancel') ? 'Cancel' : buttons[0]);
    };
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b;
      el.style.cssText = 'font:inherit;background:#0000aa;color:#fff;border:1px solid #fff;padding:4px 12px;cursor:pointer;';
      el.addEventListener('click', () => done(b));
      row.appendChild(el);
    }
    box.appendChild(row);
    back.appendChild(box);
    back.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(back);
    (area ?? row.querySelector('button'))?.focus();
  });
}

/** A file the player picks, read; '' when they pick none (the ultima3 port's picker). */
function pickFile(): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.txt,application/json,text/plain';
    input.style.display = 'none';
    document.body.appendChild(input);
    let done = false;
    const finish = (text: string): void => {
      if (done) return;
      done = true;
      input.remove();
      resolve(text);
    };
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) return finish('');
      f.text().then(finish, (e: unknown) => {
        done = true;
        input.remove();
        reject(e instanceof Error ? e : new Error(String(e)));
      });
    });
    input.addEventListener('cancel', () => finish(''));
    // A browser without the cancel event: the window has its focus back when the picker closes, and a file picked
    // has arrived by then.
    window.addEventListener('focus', () => setTimeout(() => !input.files?.length && finish(''), 1500), { once: true });
    input.click();
  });
}

/** `text` saved as a file named `name`, by the browser's download. */
function saveFile(text: string, name: string): Promise<string> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return Promise.resolve(name);
}

/** The Android app's GameFolder plugin, its half for Export (mobile/.../GameFolderPlugin.java saveFile). */
interface GameFile {
  saveFile(o: { text: string; name: string }): Promise<{ name: string } | { cancelled: true }>;
}

/**
 * Export's To a file in the Android app, whose web view downloads nothing: Android's own picker for where the file
 * goes, opened at the name offered, the game written there by the app. Null outside the Android app (or an app built
 * before it could), where the browser's download does.
 */
export function androidSave(capacitor: unknown): ((text: string, name: string) => Promise<string | null>) | null {
  const cap = capacitor as { getPlatform?: () => string; Plugins?: { GameFolder?: Partial<GameFile> } } | undefined;
  const plugin = cap?.getPlatform?.() === 'android' ? cap.Plugins?.GameFolder : undefined;
  if (!plugin?.saveFile) return null;
  return async (text, name) => {
    const got = await (plugin as GameFile).saveFile({ text, name });
    return 'cancelled' in got ? null : got.name;
  };
}

/** How long after the last press Battery saver lets the map rest. */
export const BATTERY_SAVER_REST_MS = 60_000;

/**
 * A game's maps over the screen (Ultima V's: ui/mapView.ts), where it has them: shown when asked for (hooks.showMap),
 * and given the controller's and touch pad's keys while up (`key` answers whether it took the key).
 */
export interface PageMap {
  show(underworld: boolean, focus?: string): Promise<void>;
  key(code: number, held?: boolean): boolean;
}

export function installPageHooks(g: GameCore, screen: Screen, canvas: HTMLCanvasElement, sound: PcSound, map?: PageMap): void {
  const native = Boolean((window as { Capacitor?: CapacitorLike }).Capacitor?.isNativePlatform?.());
  const scanlines = new ScanlineOverlay(canvas);
  // The screen shaders (Appearance's Shader, in a game with it): made when one is first shown. Where they cannot run, or
  // while the GPU has let go of theirs, the plain scanlines.
  let shaders: ShaderOverlay | null = null;
  const look = (o: Options): void => {
    const shader = shaderOf(o);
    let lined = shader === 'Scanlines';
    let artRows = false;
    if (shader === 'Off' || shader === 'Scanlines') shaders?.hide();
    else {
      shaders ??= new ShaderOverlay(canvas, {
        grid: { width: WIDTH, height: HEIGHT },
        onLost: () => look(g.options),
        onRestored: () => look(g.options),
      });
      lined = !shaders.show(SHADERS[shader]);
      artRows = !lined && READS_ART_ROWS.has(shader);
    }
    screen.setArtRows(artRows);
    scanlines.enabled = lined;
  };
  // A tab nobody is looking at holds where it is, music and all, and takes up again when it comes back - unless
  // the pause menu is up, whose own hold outlives the window's return (the u3 port's two holds).
  // The Android app sent to the background is held too, by Capacitor's App plugin (pause, resume): its web view may
  // not be told the page is hidden, and would go on animating, and its sound on, unseen.
  let appAway = false;
  const awake = (): void => {
    const away = document.hidden || appAway;
    screen.setAwake(!away);
    sound.setHeld('focus', away);
  };
  document.addEventListener('visibilitychange', awake);
  // With Battery saver on, the map rests a minute after the last press (screen.ts waitKey), a frame is asked for only
  // when there is something to show (screen.ts lazyFrames), and a gamepad read only while one is connected.
  screen.restAfter = () => (g.options.batterySaver ? BATTERY_SAVER_REST_MS : null);
  screen.lazyFrames = () => g.options.batterySaver;
  screen.smoothMotion = () => g.options.smoothMotion;
  // (Set once the gamepad is: Battery saver turned off, it is read at every refresh again.)
  let wakeInput = (): void => undefined;
  // With Auto Pause on, a window that loses focus, or a page hidden, while the game waits for a command opens the
  // Pause menu there (the ultima3 port's), so the player comes back to the game held: another window in front on a
  // desktop, the Android app sent to the background (Capacitor's App plugin says so too, where the web view is not
  // told). Off (the default), the game waits at its prompt as it was - a hidden page is held all the same (awake).
  const away = (): void => {
    if (g.options.autoPause && g.awaitingCommand && !g.paused) screen.push(LOST_FOCUS, false);
  };
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => document.hidden && away());
  const app = (window as { Capacitor?: { Plugins?: { App?: { addListener?: (e: string, f: () => void) => unknown } } } }).Capacitor?.Plugins
    ?.App;
  void app?.addListener?.('pause', () => {
    appAway = true;
    awake();
    away();
  });
  void app?.addListener?.('resume', () => {
    appAway = false;
    awake();
  });
  const apply = (o: Options): void => {
    wakeInput();
    screen.holds.pace = INPUT_PACES[o.maxInput];
    look(o);
    g.soundOff = o.effectsLevel === 0;
    sound.setEffects(effectsOf(o.soundChoice), o.effectsLevel);
    sound.setMusicVoice(soundtrackOf(o.soundChoice));
    sound.setMusic(o.musicLevel);
    screen.setFont(o.font);
    screen.setTileArt(o.tileSet, o.tiles);
    g.draw.avatar?.(g.appearance, g.play.avatarLady?.() ?? false);
    g.viewDirty = 1;
  };
  // A tile set made after it was chosen (the first time it is): the map drawn again in it - the small one beside the
  // dungeon's view at once, a menu up over it or not.
  screen.onTilesReady = () => {
    g.viewDirty = 1;
    g.play.settingChanged?.();
  };
  apply(g.options);
  // A press on a gamepad or the touch pad is a controller's: the game is put in controller mode if it was not,
  // since the letter commands would ignore every button (the ultima3 port's).
  const from = (source: 'gamepad' | 'touch'): void => {
    g.lastSource = source;
    if (g.options.input !== 'controller') {
      g.options.input = 'controller';
      saveOptions(g.options);
    }
  };
  window.addEventListener('keydown', () => (g.lastSource = 'keyboard'), true);
  // In Controller input the pad's keys are read by their place on the keyboard, whatever the layout (keyPlaces.ts,
  // issue #98); and what the keyboard prints on them asked of the browser for their names (the Keyboard setting's
  // Auto), again each time the window comes back - a layout may have been switched while it was away.
  screen.byPlace = () => g.options.input === 'controller';
  void learnLayout(navigator as LayoutSource);
  window.addEventListener('focus', () => void learnLayout(navigator as LayoutSource));
  // Held, a key that stands for a button does not repeat into a second press (and a second turn); the d-pad's do. The
  // keys that are B (Space, X, B) pass again where B held does (GameCore.passRepeats): asked at each repeat.
  screen.dropRepeat = (k) =>
    g.options.input === 'controller' &&
    (k === 0x0d || k === 0x1b || k === 0x20 || 'ZXBCVYQE/.'.includes(String.fromCharCode(k).toUpperCase())) &&
    !(asPad(g, k) === Pad.B && g.passRepeats);
  const send = (code: number, held = false): void => {
    // The crash box (ui/crash.ts), over everything, reads the gamepad itself: nothing beneath it is answered.
    if (menuUp()) return;
    // While a box of the page's own is up, it is the controller's to answer.
    if (pageBox) return pageBox(code);
    // While the map is showing, the controller and touch pad drive it (zoom, move, close).
    if (map?.key(code, held)) return;
    screen.push(code, true, held);
  };
  const gamepad = new GamepadInput(
    (code, held) => {
      touch.show(false);
      from('gamepad');
      send(code, held);
    },
    () => g.options.batterySaver,
    screen.holds,
    // Two neighbouring ways held go in turn where the game says (GameCore.pairsWays: Ultima V's world map and towns, issue #40).
    () => g.pairsWays,
    // B held passes again where the game says (GameCore.passRepeats: Ultima V's command prompt, outside a fight).
    () => g.passRepeats,
    undefined, // the window's focus, as ever (windowFocus.ts)
    // The pad played lost, and one back: said on the page, the game going on (padNotice.ts, #40).
    padNotice,
  );
  wakeInput = () => gamepad.wake();
  // A key or a tap: what the pad holds spent, so a pad frozen with a way held stops at the player's next key (#40).
  interruptedBy(window, gamepad);
  // Two ways held go two at a time - turn, then sail - where the game says (GameCore.sailsInTwos: a ship, issue #40).
  // W, A, S and D read as the ways they are in Controller input (input.ts asPad), before the rule.
  screen.inTwos = new InTwos(
    () => g.sailsInTwos,
    () => screen.holds.pace,
    (k) => asPad(g, k),
  );
  const touch = new TouchPad({
    send,
    holds: screen.holds,
    onPress: () => from('touch'),
    onToggle: (shown) => remember(PAD_KEY, shown ? '1' : '0'),
    shown: recall(PAD_KEY) === '1',
    fullScreen: fullScreen(),
  });
  const copy = (text: string): Promise<void> => navigator.clipboard.writeText(text);
  const steam = steamNative();
  g.hooks = {
    applyOptions: apply,
    shadersRun: () => !shaders?.unavailable,
    transfer: {
      copy,
      paste: () => navigator.clipboard.readText(),
      async pasteBox() {
        const r = await dialog('The clipboard cannot be read here. Paste the saved game below.', true, ['Cancel', 'Import']);
        screen.flushKeys();
        return r.button === 'Import' ? r.text : null;
      },
      // The Android app's web view downloads nothing: there the app saves the file itself (androidSave). A web view
      // without that offers the clipboard only.
      save: (native ? androidSave((window as { Capacitor?: unknown }).Capacitor) : saveFile) ?? undefined,
      // A file input works in the Android app as in a browser: Capacitor's web view opens the system's picker for it.
      open: pickFile,
    },
    async uninstall() {
      await clearInstalled();
      location.reload();
    },
    ...(map ? { showMap: (underworld: boolean, focus?: string) => map.show(underworld, focus) } : {}),
    async askText(title, value, max) {
      // The game's text size on the screen: a cell is the fortieth of the picture's width.
      const cell = screen.canvas.getBoundingClientRect().width / 40 || 16;
      const st = nameBoxStyle(g.options.font, g.options.tileSet, cell);
      const text = await textBox(title, value, max, st, screen.cursorFrames(st.cell * devicePixelRatio));
      screen.flushKeys();
      return text;
    },
    // The desktop app alone has a Steam to set up: web and Android show no Steam (beta) menu.
    ...(steam
      ? {
          steam: {
            status: () => steam.status(),
            launched: () => steamLaunch().steam,
            options() {
              const { playLine, compatTool, macPlay, macSync, cloud, account, cloudDefault } = steam.options();
              return {
                playLine,
                compatTool,
                macPlay,
                macSync: macSync !== false,
                cloud: account !== null && cloud[account] === true,
                cloudAny: Object.values(cloud).some((on) => on),
                cloudOffered: steamLaunch().steam && account !== null && !(account in cloud) && cloudDefault === true,
              };
            },
            setOption: (name, on) => steam.setOption(name, on),
            lineState: () => steam.lineState(),
            fixCloud: () => steam.fixCloud(),
            async copyLine() {
              const line = await steam.launchLine();
              if (line === null) return false;
              await copy(line);
              return true;
            },
            async copyReport() {
              const report = await steam.report(reportArgs());
              if (report === null) return false;
              await copy(report);
              return true;
            },
            // The system's browser, as the installer opens GOG's page (desktop/main.cjs setWindowOpenHandler).
            open: (url) => void window.open(url, '_blank'),
            cloud: cloudSaves(steam),
          },
        }
      : {}),
  };
}
