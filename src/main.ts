import './style.css';
import { Bot } from '../shared/bot.ts';
import { Game } from './game.ts';

const game = new Game(document.querySelector<HTMLCanvasElement>('#view')!, document.querySelector<HTMLElement>('#ui')!);
let last = performance.now(), paused = false;
void game.start().then(() => game.view.renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (!paused) game.frame(dt);
}));
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { __ll: { game, auto: (l = 0.85) => { const r = game.rc!; game.autopilot = new Bot(r.sim, r.me, l); }, pause: (p: boolean) => { paused = p; last = performance.now(); }, frame: (dt: number) => game.frame(dt) } });
