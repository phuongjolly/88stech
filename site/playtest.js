'use strict';

const invitation = document.querySelector('[data-playtest-prompt]');
const playtest = document.querySelector('[data-playtest-modal]');
const playfield = playtest.querySelector('[data-playtest-screen]');
const exit = playtest.querySelector('[data-playtest-close]');
const levels = [1, 29, 60, 98, 115];
let returnFocus;
let entrySource;
let loadedFrame;

function track(event, parameters = {}) {
  const data = { ...parameters, demo_entry: entrySource, demo_language: document.documentElement.lang };
  if (typeof window.gtag === 'function') {
    window.gtag('event', event, data);
  } else {
    // The site initializes the Google tag after the first interaction.
    (window.meowDemoQueue ||= []).push([event, data]);
  }
}

function closeGame() {
  playfield.replaceChildren();
  loadedFrame = null;
  playtest.close();
}

function showGame(trigger, source) {
  if (playtest.open) return;
  entrySource = source;
  returnFocus = trigger;
  const frame = document.createElement('iframe');
  frame.title = playtest.getAttribute('aria-label');
  frame.src = playtest.dataset.gameSrc;
  frame.addEventListener('load', () => {
    frame.contentDocument?.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closeGame();
    }, { capture: true });
  });
  loadedFrame = frame;
  playfield.replaceChildren(frame);
  playtest.showModal();
}

for (const button of document.querySelectorAll('[data-playtest-open]')) {
  button.addEventListener('click', () => showGame(button, invitation.hasAttribute('data-show-on-entry') ? "app_button" : "home"));
}
invitation.addEventListener('close', () => {
  if (invitation.returnValue === 'play') showGame(document.querySelector('[data-playtest-open]'), "app_prompt");
});
exit.addEventListener('click', closeGame);
playtest.addEventListener('cancel', event => {
  event.preventDefault();
  closeGame();
});
playtest.addEventListener('close', () => {
  if (!playtest.open) returnFocus?.focus({ preventScroll: true });
});
if (invitation.hasAttribute('data-show-on-entry')) invitation.showModal();

window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.source !== loadedFrame?.contentWindow || !playtest.open) return;
  const data = event.data;
  if (data?.channel !== 'meow-sort-demo') return;
  switch (data.event) {
    case 'meow_demo_open':
    case 'meow_demo_complete':
      track(data.event);
      break;
    case 'meow_demo_level_start':
      if (levels.includes(data.level) && ['initial', 'next', 'picker', 'restart'].includes(data.reason)) {
        track(data.event, { demo_level: String(data.level), demo_start_reason: data.reason });
      }
      break;
    case 'meow_demo_level_complete':
      if (levels.includes(data.level) && Number.isInteger(data.moves) && data.moves > 0) {
        track(data.event, { demo_level: String(data.level), demo_moves: data.moves });
      }
      break;
    case 'meow_demo_app_store_click':
      if (levels.includes(data.level)) track(data.event, { demo_level: String(data.level) });
      break;
  }
});
