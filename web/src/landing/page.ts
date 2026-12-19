/**
 * page.ts
 *
 * The GitHub Pages landing page itself (the owner's approved concept, 2026-12-19: docs/superpowers/specs/
 * 2026-12-19-u4-pages-landing-design.md in the ultima4 repo, carried over to Ultima V): the banner, the story, what's new, the nine looks and a dungeon fight on the
 * left; on the right the visitor's download, play in the browser, the other platforms, the note that a copy of the game
 * is needed, and the sibling games. Drawn in place of the game's canvas; nothing of the game is loaded.
 */

import './landing.css';
import { REPO, STORE } from '../brand.ts';
import { downloads, platformOf, type Platform } from './landing.ts';
import { registerSW } from 'virtual:pwa-register';

import banner from './img/banner.jpg';
import remastered from './img/remastered.jpg';
import fight from './img/fight.jpg';
import lookRemastered from './img/look-modern-pc.jpg';
import lookPcEga from './img/look-pc-ega.jpg';
import lookPcCga from './img/look-pc-cga.jpg';
import lookAppleColor from './img/look-apple2.jpg';
import lookAppleIIe from './img/look-apple2e.jpg';
import lookAppleIIc from './img/look-apple2c.jpg';
import lookShukumei from './img/look-x68k.jpg';
import lookSenshi from './img/look-x68k-original.jpg';
import lookC64 from './img/look-c64.jpg';

/** Each platform's name, its note, and its main button's words (the second choice's where it has one). */
const PLATFORMS: Record<Platform, { name: string; note: string; button: string; also?: string }> = {
  windows: { name: 'Windows', note: 'For Windows 10 and 11.', button: 'Download for Windows', also: 'Portable version' },
  mac: { name: 'macOS', note: 'For Macs with Apple Silicon and macOS 13 or later.', button: 'Download for Mac' },
  linux: { name: 'Linux', note: 'For 64-bit Linux desktops.', button: 'Download the AppImage' },
  steamos: { name: 'Steam Deck / SteamOS', note: 'Install it in Desktop Mode, then add it to Steam.', button: 'Install on SteamOS' },
  android: {
    name: 'Android',
    note: 'For Android 8 and later. You install it from the downloaded file.',
    button: 'Download for Android',
  },
  ios: {
    name: 'iPhone & iPad',
    note: 'Play in Safari. To keep it, tap Share and then Add to Home Screen.',
    button: 'Play on iPhone or iPad',
  },
  chromeos: {
    name: 'Chromebook',
    note: 'Play in Chrome. To keep it, install it from the address bar.',
    button: 'Play on your Chromebook',
  },
};

/** The order the other platforms are listed in. */
const ORDER: Platform[] = ['windows', 'mac', 'linux', 'steamos', 'android', 'ios'];

const LOOKS: [string, string][] = [
  [lookRemastered, 'Remastered'],
  [lookPcEga, 'PC EGA'],
  [lookPcCga, 'PC CGA'],
  [lookAppleColor, 'Apple Color'],
  [lookAppleIIe, 'Apple //e'],
  [lookAppleIIc, 'Apple //c'],
  [lookShukumei, 'Sharp Shukumei'],
  [lookSenshi, 'Sharp Senshi'],
  [lookC64, 'C64'],
];

const WHATS_NEW: [string, string][] = [
  [
    'Made for a controller',
    'Play the whole game with a gamepad, a Steam Deck or a touch screen. Every choice is on a menu, so there are no keys to memorise. The keyboard still works too.',
  ],
  ['Play your way', 'Choose Modern, the easier Story mode, or Classic, which plays just like the 1988 original.'],
  ['A journal', 'It remembers places, clues and who told you what. Hints point the way without spoiling anything.'],
  ['Your own Avatar', 'In the Remastered look, change how your Avatar looks at any mirror. You can dress your companions too.'],
  ["1988's bugs fixed", 'Armour protects you now. Every rule was checked against the original PC and Apple II versions.'],
  ['Saves that travel', 'Move a game between your computer, your phone and your Steam Deck.'],
];

const GITHUB = `https://github.com/${REPO}`;
const DOC = (file: string): string => `${GITHUB}/blob/main/${file}`;

/** Find out more: the repository's pages a player would want, the issues, and the maker's channel. */
const MORE: [string, string, string][] = [
  ['Report an issue', `${GITHUB}/issues`, "Found a bug, or something that doesn't feel right? Let us know on GitHub."],
  ['More information', DOC('README.md'), 'How to install and play, the settings, and the credits.'],
  ["Everything that's new", DOC('docs/features.md'), 'Every change the new engine makes, in full.'],
  ['Fixing the 1988 game', DOC('docs/fixing-1988.md'), 'How the old bugs were found, down to the original Apple II disks.'],
  ['For advanced players', DOC('docs/advanced.md'), 'Command-line options, and how each build keeps itself up to date.'],
  ['History & Retrospective', 'https://youtu.be/mGlNGo1kQXo', 'The Tyranny of Virtue. A video retrospective of Ultima V by Majuular.'],
  ['ChangeNode on YouTube', 'https://www.youtube.com/@ChangeNode', 'Video essays on software and game development.'],
];

/** The game's own fonts (public/fonts), under the site's base. */
function loadFonts(base: string): void {
  for (const [family, file] of [
    ['U5 Fell', 'IMFeENrm28P.ttf'],
    ['U5 Atkinson', 'AtkinsonHyperlegibleMono.ttf'],
    ['U5 Pixel', 'Sixtyfour.ttf'],
  ]) {
    const face = new FontFace(family, `url(${base}fonts/${file})`);
    document.fonts.add(face);
    void face.load().catch(() => {});
  }
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The landing page, drawn in place of the game: `version` the release's (VITE_RELEASE_VERSION), `base` the site's path. */
/**
 * A returning player's page: the game's service worker, installed when they played, would keep serving the landing of
 * the version they played (the game asks before it updates, appStart.ts). Here nothing is running to interrupt, so a
 * waiting update is taken at once and the page reloads as the new release. A first visit registers nothing: viewing
 * the page downloads none of the game.
 */
function freshen(): void {
  if (!location.protocol.startsWith('http') || import.meta.env.DEV || !navigator.serviceWorker?.controller) return;
  const update = registerSW({
    onNeedRefresh() {
      void update(true);
    },
  });
}

export function showLanding(
  version: string | undefined = import.meta.env.VITE_RELEASE_VERSION as string | undefined,
  base: string = import.meta.env.BASE_URL,
): void {
  freshen();
  loadFonts(base);
  const here = platformOf(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  const links = downloads(version || undefined, base);
  const p = PLATFORMS[here];
  const plays = links[here].href === '?play';
  // The game's page is fixed and unzoomable for play; the landing reads like any page.
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
  document.getElementById('screen')?.remove();
  document.body.classList.add('landing');
  document.title = 'Ultima V: Warriors of Destiny';

  const others = ORDER.filter((k) => k !== here)
    .map((k) => `<a href="${esc(links[k].href)}"><b>${PLATFORMS[k].name}</b><span aria-hidden="true">›</span></a>`)
    .join('');
  const intel = here === 'mac' ? ` <a href="?play">Intel Mac? Play in your browser instead.</a>` : '';
  const deck = here === 'linux' ? ` <a href="${esc(links.steamos.href)}">Steam Deck? Use the SteamOS version.</a>` : '';
  // An Android tablet asking for the desktop site looks like Linux, but with touch.
  const tablet =
    here === 'linux' && (navigator.maxTouchPoints ?? 0) > 1
      ? ` <a href="${esc(links.android.href)}">On an Android tablet? Get the Android version.</a>`
      : '';
  const also = links[here].also && p.also ? `<a class="btn secondary" href="${esc(links[here].also.href)}">${p.also}</a>` : '';

  const page = document.createElement('div');
  page.className = 'landing-page';
  page.innerHTML = `
<div class="hero" role="img" aria-label="Ultima V: Warriors of Destiny, 1988 to 2026. The box's painting of a knight facing three Shadowlords." style="background-image:url(${banner})"></div>
<div class="wrap">
  <main>
    <h1 class="visually-hidden">Ultima V: Warriors of Destiny</h1>
    <img class="plate" src="${remastered}" width="960" height="600" alt="">
    <h2>The classic, rebuilt to play today</h2>
    <p>Lord British is lost in the Underworld. Blackthorn rules in his place, and the Shadowlords walk the land. You return to Britannia as the Avatar to set things right. The world and the story are just as you remember them. What's new is how it plays. You choose what to do from a menu instead of memorising commands. A journal keeps track of what people tell you. It all runs on your own copy of the game.</p>
    <h2>What's new</h2>
    <div class="cards">${WHATS_NEW.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
    <h2>Nine looks, one game</h2>
    <div class="looks">${LOOKS.map(([src, name]) => `<figure><img src="${src}" loading="lazy" alt="Lord British's castle in the ${name} look">${name}</figure>`).join('')}</div>
    <h2>Below Britannia</h2>
    <img class="plate" src="${fight}" width="960" height="600" loading="lazy" alt="A fight in a dungeon cave, against a daemon and its gargoyles">
    <h2>Find out more</h2>
    <div class="cards more-links">${MORE.map(([t, href, d]) => `<div><h3><a href="${esc(href)}">${esc(t)}</a></h3><p>${d}</p></div>`).join('')}</div>
  </main>
  <div class="rail">
    <aside class="side">
      <h2 class="panel-title">Begin thy quest</h2>
      <div class="note">${p.note}${intel}${deck}${tablet}</div>
      <a class="btn primary" href="${esc(links[here].href)}">${p.button}</a>
      ${also}
      ${plays ? '' : '<a class="btn secondary" href="?play">Play in your browser</a>'}
      <div class="list"><div>Other platforms</div>${others}</div>
      <div class="need"><b>You'll need a copy of Ultima V.</b> Get it from <a href="${STORE.url}">GOG</a>, <a href="https://store.steampowered.com/app/3067520/">Steam</a> or another store. Show the game where your copy is once, and it remembers.</div>
    </aside>
    <div class="more">
      <h2 class="panel-title small">Also try Ultima III and Ultima IV</h2>
      <a href="https://synthwave-pixel.github.io/ultima3/">Ultima III: Exodus <span aria-hidden="true">›</span></a>
      <a href="https://synthwave-pixel.github.io/ultima4/">Ultima IV: Quest of the Avatar <span aria-hidden="true">›</span></a>
    </div>
  </div>
</div>
<footer>${version ? `v${esc(version)} · ` : ''}<a href="https://github.com/${REPO}">Source and documentation</a> · Ultima is a trademark of Electronic Arts. This is an independent project and isn't affiliated with or endorsed by Electronic Arts or Origin Systems.</footer>`;
  document.body.prepend(page);
}
