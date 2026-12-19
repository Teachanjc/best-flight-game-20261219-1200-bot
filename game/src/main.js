import { createGame, bindInput, tick, debugState } from './game.js';

const canvas = document.getElementById('game');
const game = createGame(canvas);
bindInput(game);

window.__sky = {
  state: () => debugState(game),
  start: () => {
    const e = new KeyboardEvent('keydown', { code: 'Enter' });
    window.dispatchEvent(e);
  },
  autopilot: (on) => {
    game.missions.autopilot = on;
  },
  key: (code, down) => {
    const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { code });
    window.dispatchEvent(e);
  },
};

function frame(now) {
  tick(game, now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
