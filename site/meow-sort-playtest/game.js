'use strict';

const params = new URLSearchParams(location.search);
const lang = params.get('lang');
const copy = Object.hasOwn(window.meowSortCopy, lang) ? window.meowSortCopy[lang] : window.meowSortCopy.en;
document.documentElement.lang = lang === 'tw' ? 'zh-Hant' : Object.hasOwn(window.meowSortCopy, lang) ? lang : 'en';
if (params.has('embedded')) document.documentElement.dataset.embedded = '';
document.querySelector('#demo-note').textContent = copy.note;
const { levels, art, store } = window.catSortData;
const engine = window.catSortEngine;
const game = document.querySelector('#game');
const shades = ['Pink', 'Blue', 'Amber', 'Green', 'Purple', 'Mint'];
const floors = [180, 335, 495, 655];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const spriteCache = new Map();

function preloadWalkers() {
  if (motion.matches) return;
  for (const breed of new Set(level.houses.flat().map(engine.breedOf))) {
    if (spriteCache.has(breed)) continue;
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = art[`Cat_${breed}_Walk`];
    spriteCache.set(breed, image);
  }
}

const storageKey = 'meow-sort.web-playtest.v2';
let profile = { stars: {}, coins: 0, hints: 3, current: 1, sound: true, music: true };
try { profile = { ...profile, ...JSON.parse(localStorage.getItem(storageKey)) }; } catch {}
let level = levels.find(item => item.id === profile.current) ?? levels[0];
let board = profile.board?.level === level.id ? profile.board.state : engine.initial(level);
let history = profile.board?.level === level.id ? profile.board.history : [];
let undos = profile.board?.level === level.id ? profile.board.undos : 3;
let modal = engine.won(board) ? (level === levels.at(-1) ? 'download' : 'victory') : '';
let busy = false;
let highlighted = null;
let notice = '';
let result = modal ? { stars: profile.stars[level.id], previous: profile.stars[level.id], coins: 0 } : null;
const music = new Audio(art.VillageMusic);
music.preload = 'none';
music.loop = true;
music.volume = 0.26;

function report(event, data = {}) {
  if (!params.has('embedded')) return;
  window.parent.postMessage({ channel: 'meow-sort-demo', event, ...data }, location.origin === 'null' ? '*' : location.origin);
}

let attemptReason = 'initial';
let attemptStarted = false;

function save() {
  if (level.id) {
    profile.current = level.id;
    profile.board = { level: level.id, state: board, history, undos };
  }
  try { localStorage.setItem(storageKey, JSON.stringify(profile)); } catch {}
}

const sounds = new Map();

function audio(name) {
  if (!profile.sound || !art[name]) return;
  if (!sounds.has(name)) {
    const sound = new Audio(art[name]);
    sound.volume = 0.45;
    sounds.set(name, sound);
  }
  const sound = sounds.get(name);
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

function syncMusic() {
  if (!profile.music || document.hidden) music.pause();
  else if (music.paused) music.play().catch(() => {});
}
document.addEventListener('visibilitychange', syncMusic);

function img(name, className = '') {
  return art[name] ? `<img class="${className}" src="${art[name]}" alt="" draggable="false">` : '';
}
const icons = {
  Undo: 'Undo', Restart: 'Restart', Hint: 'Hint', Home: 'Home', Settings: 'Settings',
  Levels: 'Map', Shop: 'Shop', Play: 'Play', Resume: 'Play', Close: 'Close', Replay: 'Restart',
};
const icon = name => img('UI_' + (icons[name] ?? name), 'icon');
function button(action, title, color = 'Green', glyph = '', extra = '') {
  return `<button data-action="${action}" class="wide ${color}" ${extra}>${glyph ? icon(glyph) : ''}<span>${title}</span></button>`;
}
function tile(action, title, glyph = title, color = 'Cream') {
  return `<button data-action="${action}" aria-label="${title}" class="tile ${color}">${icon(glyph)}</button>`;
}
function stars(count = 3) {
  return `<span class="stars" aria-label="${count}/3">${Array.from({ length: 3 }, (_, i) => img('UI_Star', i >= count ? 'unearned' : '')).join('')}</span>`;
}

function hud() {
  return `<header class="hud">
    <button class="resource" data-action="shop" aria-label="${copy.shop} · 5/5"><span class="heart">${icon('Heart')}<b>5</b></span> ${copy.full} ${icon('Plus')}</button>
    <div class="resource level-label"><span>${copy.level} ${level.id}${level.difficulty !== 'normal' ? ` <b class="difficulty ${level.difficulty}">${copy[level.difficulty]}</b>` : ''}</span>${stars()}</div>
    <button class="resource" data-action="shop" aria-label="${profile.coins} ${copy.coins} · ${copy.shop}">${icon('Coin')} ${profile.coins} ${icon('Plus')}</button>
    ${tile('pause', copy.pause, 'Pause')}
  </header>`;
}

function geometry() {
  const { clientWidth: width, clientHeight: height } = game;
  const count = board.houses.length;
  const cols = count === 4 ? 2 : Math.min(3, count);
  const rows = count > 3 ? 2 : 1;
  const spacing = Math.min((width - 28) / cols, 185);
  const top = Math.min(155, height * 0.20);
  const bottom = height - Math.min(233, height * 0.28);
  const room = Math.max(86, bottom - top);
  const scale = Math.min((spacing - 8) / 542, (room - (rows - 1) * 10) / rows / 913);
  const cottageHeight = 913 * scale;
  const basketSpacing = Math.min((Math.min(width * 0.94, 386) - 28) / 5, 70);
  return {
    scale, cottageHeight,
    houses: board.houses.map((_, index) => ({
      x: width / 2 + (count === 5 ? (index < 2 ? index - 0.5 : index - 3) : index % cols - (cols - 1) / 2) * spacing,
      y: rows === 1 ? bottom - (room - cottageHeight) * 0.35 :
        (top + bottom + rows * cottageHeight + 10) / 2 - ((count === 5 ? index < 2 : index < cols) ? cottageHeight + 10 : 0),
    })),
    baskets: board.baskets.map((_, index) => ({ x: width / 2 + (index - (board.unlocked - 1) / 2) * basketSpacing, y: height - 168 })),
  };
}

function boardParts() {
  const { houses, baskets, scale, cottageHeight } = geometry();
  const cottage = (cats, index) => {
    const { x, y } = houses[index];
    const lit = highlighted?.kind === 'house' && highlighted.index === index;
    const lock = board.locks[index];
    const isComplete = !lock && engine.completed(cats);
    return `<button class="cottage ${lit ? 'highlight' : ''}" data-house="${index}"
      style="left:${x}px;top:${y - cottageHeight}px;width:${542 * scale}px;height:${cottageHeight}px"
      aria-label="#${index + 1}${lock ? ' · ' + copy.locked : isComplete ? ' · ' + copy.sorted : !cats.length ? ' · ' + copy.empty : ''}" ${busy ? 'disabled' : ''}>
      ${img('Cottage_' + shades[index], 'tower')}
      ${lock ? `<span class="locked-door">${img('Cottage_Door_Locked')}${img('Item_Padlock_' + lock, 'padlock')}</span>` :
        [...cats].reverse().map((cat, floor) => {
          const trait = engine.traitOf(cat);
          return `<span class="cubby" style="bottom:${(floors[floor] - 89) / 913 * 100}%">${img('CatHead_' + engine.breedOf(cat) + (trait === 'Sleep' ? '_Sleep' : ''))}
            ${trait === 'Sleep' ? '<i class="sleep">Zz</i>' : trait ? img(itemArt(trait), 'cat-item') : ''}</span>`;
        }).join('')}
      <span class="plaque" style="font-size:${26 * scale}px">#${index + 1}</span>
      ${isComplete ? `<span class="garland">${copy.sorted}</span>` : ''}
    </button>`;
  };
  const basket = (cat, index) => {
    const { x, y } = baskets[index];
    const lit = highlighted?.kind === 'basket' && highlighted.index === index;
    return `<button class="basket ${lit ? 'highlight' : ''}" data-basket="${index}" style="left:${x}px;top:${y}px"
      aria-label="${copy.basket} ${index + 1}${cat ? ' · 🐈' : ''}" ${!cat || busy ? 'disabled' : ''}>
      ${img('WickerBasket', 'wicker')}${cat ? img('Cat_Resting_' + engine.breedOf(cat), 'resting') : ''}
      <span class="basket-tag">${index + 1}</span>
    </button>`;
  };
  return [
    ['hud', hud()],
    ...board.houses.map((cats, index) => ['house-' + index, cottage(cats, index)]),
    ...board.baskets.slice(0, board.unlocked).map((cat, index) => ['basket-' + index, basket(cat, index)]),
    ['actions', `<footer class="actions">
      ${action('Undo', undos, !history.length || !undos || busy)}
      ${action('Restart', null, busy)}
      ${action('Hint', profile.hints, busy)}
    </footer>`],
    ...(notice ? [['toast', `<output role="status" class="toast">${notice}</output>`]] : []),
  ];
}

const itemArt = trait => trait === 'Fish' ? 'Item_CatFood_Fish' : 'Item_Key_' + trait;

function action(name, badge, disabled) {
  return `<div class="action"><button class="tile Cream" data-action="${name.toLowerCase()}" aria-label="${copy[name.toLowerCase()]}" ${disabled ? 'disabled' : ''}>${icon(name)}
    ${badge === null ? '' : `<b class="badge">${badge}</b>`}</button><small>${copy[name.toLowerCase()]}</small></div>`;
}
function panel(title, content, style = '', closable = false) {
  const sign = style === 'victory' ? 'Menu_Sign_Victory' : style === 'sad' ? 'Menu_Sign_Sad' : 'Menu_Sign';
  const artwork = !motion.matches && art[sign + '_Animated'] ? sign + '_Animated' : sign;
  return `<div class="veil"><section class="panel" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1">
    <div class="sign ${style}">${img(artwork)}<h1>${title}</h1>
      ${closable ? tile('close', copy.close, 'Close') : ''}</div>
    <div class="card content">${content}</div>
  </section></div>`;
}

function overlay() {
  const moves = `${copy.moves} ${board.moves} · ${copy.target} ${level.target}`;
  const best = profile.stars[level.id] ?? 0;
  switch (modal) {
    case 'pause':
      return panel(copy.pause, `<h2>${copy.level} ${level.id}</h2><div class="stats"><p>${moves}</p>${stars(best)}<small>${copy.best} ${best}/3</small></div>
        ${button('close', copy.resume, 'Green', 'Resume')}
        <div class="mini-row">${tile('levels', copy.levels, 'Levels', 'Peach')}${tile('confirm', copy.restart, 'Restart', 'Blue')}${tile('settings', copy.settings, 'Settings')}</div>`);
    case 'restart':
      return panel(copy.restart, `<p>${copy.again}</p>${button('keep', copy.keep)}${button('restart-now', copy.restart, 'Peach', 'Restart')}`);
    case 'stuck':
      return panel(copy.stuck, `<p>${copy.noMoves}</p>${button('undo', copy.undo, 'Green', 'Undo', undos && history.length ? '' : 'disabled')}
        ${button('restart-now', copy.restart, 'Blue', 'Restart')}${tile('levels', copy.levels, 'Levels')}`, 'sad');
    case 'victory':
      return panel(copy.complete, `${stars(result.stars)}
        ${result.stars > result.previous ? `<span class="record">★ ${copy.record} ★</span>` : `<small>${copy.best} ${best}/3</small>`}
        <div class="ribbon"><span>${icon('Coin')}+${result.coins} ${copy.coins}</span><span>🧶 ${moves}</span></div>
        ${button('next', copy.next, 'Green', 'Play')}
        <div class="mini-row">${tile('levels', copy.levels, 'Levels')}${tile('confirm', copy.replay, 'Replay', 'Blue')}</div>`, 'victory');
    case 'download':
      return panel(copy.complete, `${stars(result?.stars ?? profile.stars[levels.at(-1).id] ?? 3)}
        <p>${copy.end}</p><a class="wide Green store" href="${store}" target="_blank" rel="noopener">${copy.download}</a>
        ${button('levels', copy.levels, 'Cream', 'Levels')}`, 'victory');
    case 'settings':
      return panel(copy.settings, `<label class="toggle">${copy.sound}<input type="checkbox" data-setting="sound" ${profile.sound ? 'checked' : ''}></label>
        <label class="toggle">${copy.music}<input type="checkbox" data-setting="music" ${profile.music ? 'checked' : ''}></label>
        ${button('close', copy.done)}`, '', true);
    case 'shop':
      return panel(copy.shop, `<p>${icon('Coin')} ${profile.coins} ${copy.coins}</p><p>${icon('Hint')} ${profile.hints}</p>
        ${button('buy-hint', copy.buy, 'Gold', 'Hint', profile.coins < 30 ? 'disabled' : '')}${button('close', copy.done)}`, '', true);
    case 'levels':
      return `<div class="map-veil"><section class="level-list" role="dialog" aria-modal="true" aria-label="${copy.levels}" tabindex="-1">
        <header><button data-action="close">${copy.close}</button><b>${copy.levels}</b></header>
        ${levels.map(item => `<button class="level-row ${item.id === level.id ? 'current' : ''}" data-level="${item.id}"><b>${item.id}</b>
        <span><strong>${copy.level} ${item.id}</strong><small>${copy.target} ${item.target}</small>${stars(profile.stars[item.id] ?? 0)}</span><span aria-hidden="true">›</span></button>`).join('')}
      </section></div>`;
    default: return '';
  }
}

game.innerHTML = `<div class="surface"></div><span class="playtest-ribbon"><span>${copy.ribbon}</span></span><div class="overlay-root"></div>`;
const surface = game.querySelector('.surface');
const dialogLayer = game.querySelector('.overlay-root');
const mounted = new Map();
const template = document.createElement('template');
let lastOverlay = '';
let lastModal = '';
let background;

function render() {
  const focus = document.activeElement;
  const selector = game.contains(focus) && focus.matches('button') ?
    [...focus.attributes].find(attribute => ['data-action', 'data-house', 'data-basket', 'data-level'].includes(attribute.name)) : null;
  const scene = ({4: 'Forest', 5: 'Meadow', 6: 'Village'})[board.houses.length] ?? 'Seaside';
  if (scene !== background) {
    game.style.backgroundImage = `url("${art['Background_' + scene]}")`;
    background = scene;
  }
  const parts = new Map(boardParts());
  for (const [key, part] of mounted) {
    if (parts.has(key)) continue;
    part.element.remove();
    mounted.delete(key);
  }
  for (const [key, markup] of parts) {
    const part = mounted.get(key);
    if (part?.markup === markup) continue;
    template.innerHTML = markup;
    const element = template.content.firstElementChild;
    if (part) part.element.replaceWith(element);
    else surface.append(element);
    mounted.set(key, { markup, element });
  }
  surface.inert = Boolean(modal);
  game.classList.toggle('walking', busy);
  const content = overlay();
  if (content !== lastOverlay) {
    dialogLayer.innerHTML = content;
    lastOverlay = content;
  }
  if (lastModal !== modal && modal) game.querySelector('[role="dialog"]')?.focus();
  else if (selector && !focus.isConnected) {
    game.querySelector(`[${selector.name}="${selector.value}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }
  lastModal = modal;
}

function start(id, reason) {
  attemptReason = reason;
  attemptStarted = false;
  level = levels.find(item => item.id === id) ?? levels[0];
  board = engine.initial(level);
  history = [];
  undos = 3;
  highlighted = null;
  result = null;
  notice = '';
  modal = '';
  audio('SfxStart');
  save();
  render();
  entrance();
  setTimeout(preloadWalkers, 180);
}

function indicate(text, element) {
  notice = text;
  audio('SfxWarning');
  render();
  game.querySelector(element)?.animate([
    { translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' },
  ], { duration: 300 });
  setTimeout(() => { if (notice === text) { notice = ''; render(); } }, 2100);
}

function entrance() {
  if (motion.matches) return;
  audio('SfxWhoosh');
  for (const [i, cottage] of [...game.querySelectorAll('.cottage')].entries()) {
    cottage.animate([{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 -5px' },
      { opacity: 1, translate: '0 0' }], { duration: 500, delay: 80 + i * 45, fill: 'backwards', easing: 'ease-out' });
  }
  for (let i = 0; i < 3; i++) {
    const cloud = new Image();
    cloud.src = art['Cloud_Fluffy_' + (i % 3 + 1)];
    cloud.alt = '';
    cloud.className = 'transition-cloud';
    cloud.style.top = (i % 3 * 30 - 7) + '%';
    cloud.style.left = (i % 2 ? '24%' : '-24%');
    game.append(cloud);
    const direction = i % 2 ? 1 : -1;
    cloud.animate([{ opacity: 1, transform: 'scale(1.35)' },
      { opacity: 0, transform: `translateX(${direction * 110}%) scale(1.15)` }],
      { duration: 620, delay: i % 3 * 45, fill: 'both', easing: 'ease-in' }).finished.then(() => cloud.remove());
  }
}

function particle(x, y, symbol, dx, dy, duration, kind, delay = 0) {
  const element = document.createElement('span');
  element.className = 'particle ' + kind;
  element.textContent = symbol;
  element.style.left = x + 'px';
  element.style.top = y + 'px';
  game.append(element);
  element.animate([{ opacity: .95, transform: 'translate(-50%, -50%) scale(.7)' },
    { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(45deg) scale(1.25)` }],
    { duration, delay, fill: 'backwards', easing: 'ease-out' }).finished.then(() => element.remove());
}

function celebrate(houses, victory) {
  if (motion.matches) return;
  const layout = geometry();
  for (const index of houses) {
    const point = layout.houses[index];
    game.querySelector(`[data-house="${index}"]`)?.animate([
      { scale: '1' }, { scale: '1.055' }, { scale: '1' },
    ], { duration: 460, easing: 'ease-out' });
    for (let i = 0; i < 6; i++) {
      const angle = Math.PI * 2 * i / 6;
      particle(point.x, point.y - layout.cottageHeight / 2, i % 3 ? '✧' : '✦',
        Math.cos(angle) * 64, Math.sin(angle) * 64, 560 + i * 22, 'spark');
    }
  }
  if (victory) for (let i = 0; i < 16; i++) {
    const x = game.clientWidth * ((i * 11 % 17) / 16);
    particle(x, game.clientHeight * .2, ['✦', '▪', '✧'][i % 3], (i % 2 ? -1 : 1) * 35,
      game.clientHeight * (.4 + (i % 7) * .04), 850 + (i % 7) * 115, 'confetti color-' + (i % 4));
  }
}

async function walk(routes, previousLocks = []) {
  if (!routes.length || motion.matches) return;
  const positions = geometry();
  const point = (kind, index) => {
    const anchor = positions[kind === 'house' ? 'houses' : 'baskets'][index];
    return { x: anchor.x, y: anchor.y - (kind === 'house' ? 100 * positions.scale : 8) };
  };
  await Promise.all(routes.map(async (route, index) => {
    const from = point(route.kind, route.source);
    const to = point(route.targetKind, route.target);
    const cat = document.createElement('span');
    cat.className = 'walker';
    cat.setAttribute('aria-hidden', 'true');
    const sheet = new Image();
    sheet.alt = '';
    sheet.src = art[`Cat_${route.breed}_Walk`];
    cat.append(sheet);
    const direction = from.x > to.x ? -1 : 1;
    const path = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t + Math.sin(Math.PI * t) * 37;
      return { transform: `translate(${x}px, ${y}px) translate(-50%, -80%) scaleX(${direction})` };
    });
    if (route.trait) {
      const item = new Image();
      item.alt = '';
      item.src = art[itemArt(route.trait)];
      item.className = 'flying-item';
      game.append(item);
      const match = route.trait === 'Fish' ? -1 : previousLocks.findIndex(lock => lock === route.trait);
      const target = match >= 0 ? point('house', match) : { x: game.clientWidth / 2, y: game.clientHeight * .28 };
      item.animate([
        { transform: `translate(${from.x}px, ${from.y}px) scale(.5)`, opacity: 0 },
        { opacity: 1, offset: .23 },
        { transform: `translate(${target.x}px, ${target.y}px) scale(1.1)`, opacity: 0 },
      ], { duration: 625, fill: 'both', easing: 'ease-out' }).finished.then(() => item.remove());
    }
    game.append(cat);
    const duration = 380 + Math.hypot(to.x - from.x, to.y - from.y) * .85;
    const delay = index * 82;
    const animation = cat.animate(path, { duration, delay, fill: 'both' });
    cat.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay, fill: 'both' });
    sheet.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-91.666667%)' }],
      { duration: 660, delay, iterations: Infinity, easing: 'steps(12, jump-none)' });
    if (index === 0) {
      for (const t of [.2, .48, .76]) {
        particle(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + Math.sin(Math.PI * t) * 37,
          '🐾', 0, 5, 280, 'paw', delay + t * duration);
      }
      audio('SfxPawA');
    }
    try { await animation.finished; } finally { cat.remove(); }
  }));
}

async function move(kind, index) {
  if (busy || modal) return;
  const update = engine.play(board, kind, index);
  if (!update) {
    const house = kind === 'house' ? board.houses[index] : null;
    const text = house ? board.locks[index] ? copy.locked : engine.traitOf(house.at(-1)) === 'Sleep' ? copy.sleep :
      !house.length ? copy.empty : engine.completed(house) ? copy.sorted : copy.noSpace : copy.noSpace;
    if (text) indicate(text, `[data-${kind}="${index}"]`);
    return;
  }
  if (!attemptStarted) {
    attemptStarted = true;
    report('meow_demo_level_start', { level: level.id, reason: attemptReason });
  }
  busy = true;
  notice = '';
  highlighted = null;
  const before = board;
  history.push(before);
  board = update.departed;
  audio('SfxPickup1');
  render();
  await walk(update.routes, before.locks);
  const unlocked = before.locks.flatMap((lock, i) => lock && !update.next.locks[i] ? [i] : []);
  if (unlocked.length) audio('SfxUnlock');
  if (update.routes.some(route => route.trait === 'Fish')) audio('SfxWake');
  board = update.arrived;
  if (update.reactive.length) {
    board.baskets = board.baskets.map((cat, slot) => update.reactive.some(route => route.source === slot) ? null : cat);
    render();
    await walk(update.reactive);
  }
  board = update.next;
  busy = false;
  if (board.houses.filter(engine.completed).length > before.houses.filter(engine.completed).length) audio('SfxComplete1');
  if (engine.won(board)) {
    const previous = profile.stars[level.id] ?? 0;
    const stars = board.moves <= level.target ? 3 : board.moves <= level.target + 3 ? 2 : 1;
    const coins = Math.max(0, stars - previous) * 20;
    result = { previous, stars, coins };
    profile.stars[level.id] = Math.max(previous, stars);
    profile.coins += coins;
    report('meow_demo_level_complete', { level: level.id, moves: board.moves });
    const playlist = levels.map(item => item.id).join(',');
    if (profile.completedPlaylist !== playlist && levels.every(item => profile.stars[item.id] > 0)) {
      profile.completedPlaylist = playlist;
      report('meow_demo_complete');
    }
    audio('SfxVictory');
    modal = level === levels.at(-1) ? 'download' : 'victory';
  } else if (!engine.options(board).length) {
    modal = 'stuck';
  }
  save();
  render();
  const freshlySorted = board.houses.flatMap((house, i) =>
    !board.locks[i] && engine.completed(house) && (before.locks[i] || !engine.completed(before.houses[i])) ? [i] : []);
  celebrate([...new Set([...unlocked, ...freshlySorted])], engine.won(board));
}

let pendingHint = false;
let hintWorker;

function solveHint(snapshot) {
  if (location.protocol === 'file:') return Promise.resolve(engine.hint(snapshot));
  hintWorker ??= new Worker('hint-worker.js');
  return new Promise((resolve, reject) => {
    hintWorker.onmessage = event => resolve(event.data);
    hintWorker.onerror = error => {
      hintWorker.terminate();
      hintWorker = null;
      reject(error);
    };
    hintWorker.postMessage(snapshot);
  });
}

async function requestHint() {
  const snapshot = board;
  const control = game.querySelector('[data-action="hint"]');
  pendingHint = true;
  control?.setAttribute('aria-busy', 'true');
  let hint;
  try { hint = await solveHint(snapshot); } catch { hint = null; }
  finally {
    pendingHint = false;
    control?.removeAttribute('aria-busy');
  }
  if (snapshot !== board || busy || modal) return;
  if (!hint) { indicate(copy.noHint, '[data-action="hint"]'); return; }
  highlighted = hint;
  profile.hints--;
  audio('SfxHint');
  save();
  render();
}

let returnModal = '';
game.addEventListener('click', event => {
  if (event.target.closest('a.store')) {
    report('meow_demo_app_store_click', { level: level.id });
    return;
  }
  const control = event.target.closest('button');
  if (!control || control.disabled || busy) return;
  syncMusic();
  if (control.dataset.house !== undefined) { void move('house', Number(control.dataset.house)); return; }
  if (control.dataset.basket !== undefined) { void move('basket', Number(control.dataset.basket)); return; }
  if (control.dataset.level) { start(Number(control.dataset.level), 'picker'); return; }
  audio('SfxTap');
  switch (control.dataset.action) {
    case 'next': start(levels[levels.indexOf(level) + 1]?.id, 'next'); return;
    case 'pause': modal = 'pause'; break;
    case 'levels': returnModal = modal; modal = 'levels'; break;
    case 'settings':
    case 'shop':
      returnModal = modal;
      modal = control.dataset.action;
      break;
    case 'close':
      modal = ['settings', 'shop', 'levels'].includes(modal) ? returnModal : '';
      returnModal = '';
      break;
    case 'confirm':
    case 'restart':
      returnModal = modal;
      modal = 'restart';
      break;
    case 'keep': modal = returnModal; returnModal = ''; break;
    case 'restart-now': start(level.id, 'restart'); return;
    case 'undo':
      if (!history.length || !undos) return;
      board = { ...history.pop(), unlocked: board.unlocked };
      undos--;
      highlighted = null;
      modal = '';
      break;
    case 'hint':
      if (pendingHint) return;
      if (highlighted) { highlighted = null; break; }
      if (!profile.hints) { modal = 'shop'; break; }
      void requestHint();
      return;
    case 'buy-hint':
      if (profile.coins >= 30) { profile.coins -= 30; profile.hints++; }
      break;
    default: return;
  }
  notice = '';
  save();
  render();
});
game.addEventListener('change', event => {
  const key = event.target.dataset.setting;
  if (!['sound', 'music'].includes(key)) return;
  profile[key] = event.target.checked;
  syncMusic();
  save();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !busy) {
    if (!modal) modal = 'pause';
    else if (['pause', 'levels', 'settings', 'shop', 'restart'].includes(modal)) {
      modal = ['settings', 'shop', 'restart', 'levels'].includes(modal) ? returnModal : '';
      returnModal = '';
    } else return;
    render();
  }
  if (event.key === 'Tab' && modal) {
    const controls = [...game.querySelectorAll('[role="dialog"] button:not(:disabled), [role="dialog"] a[href], [role="dialog"] input')];
    if (!controls.length) return;
    const index = controls.indexOf(document.activeElement);
    if (event.shiftKey ? index <= 0 : index === controls.length - 1) {
      event.preventDefault();
      controls[event.shiftKey ? controls.length - 1 : 0].focus();
    }
  }
});
let lastWidth = game.clientWidth;
let lastHeight = game.clientHeight;
new ResizeObserver(() => {
  if (busy || (lastWidth === game.clientWidth && lastHeight === game.clientHeight)) return;
  lastWidth = game.clientWidth;
  lastHeight = game.clientHeight;
  render();
}).observe(game);
render();
report('meow_demo_open');
if (!modal) entrance();
setTimeout(preloadWalkers, 180);
