import { Game } from './engine/Game';
import { SCREEN_W, SCREEN_H } from './constants';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width  = SCREEN_W;
canvas.height = SCREEN_H;

function resize(): void {
  const scaleX = window.innerWidth  / SCREEN_W;
  const scaleY = window.innerHeight / SCREEN_H;
  const scale  = Math.min(scaleX, scaleY);
  canvas.style.width  = `${Math.round(SCREEN_W * scale)}px`;
  canvas.style.height = `${Math.round(SCREEN_H * scale)}px`;
}

window.addEventListener('resize', resize);
resize();

const game = new Game(canvas);
game.start();
