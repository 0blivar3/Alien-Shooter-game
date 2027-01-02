import { Game } from './systems/Game.js';

const loading = document.querySelector('#loading');
const menu = document.querySelector('#menu');
const hud = document.querySelector('#hud');
const pause = document.querySelector('#pause');
const death = document.querySelector('#death');
const contextLost = document.querySelector('#context-lost');

let game;

const failStartup = (error) => {
  console.error('XENOMORPH: OUTBREAK startup failed:', error);
  window.showStartupError?.(error?.message || String(error));
};

try {
  game = new Game(document.body);
} catch (error) {
  failStartup(error);
}

if (game) {
  const canvas = game.renderer.domElement;

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    game.pause();
    hud.classList.add('hidden');
    pause.classList.add('hidden');
    contextLost.classList.remove('hidden');
  });

  canvas.addEventListener('webglcontextrestored', () => {
    contextLost.classList.add('hidden');
    window.location.reload();
  });

  document.querySelector('#startup-reload').addEventListener('click', () => window.location.reload());
  document.querySelector('#context-reload').addEventListener('click', () => window.location.reload());

  document.querySelector('#deploy').addEventListener('click', () => {
    menu.classList.add('hidden');
    hud.classList.remove('hidden');
    game.start();
    game.lock();
  });

  document.querySelector('#resume').addEventListener('click', () => {
    pause.classList.add('hidden');
    hud.classList.remove('hidden');
    game.resume();
  });

  document.querySelector('#restart').addEventListener('click', () => {
    pause.classList.add('hidden');
    death.classList.add('hidden');
    hud.classList.remove('hidden');
    game.reset();
    game.lock();
  });

  document.querySelector('#retry').addEventListener('click', () => {
    death.classList.add('hidden');
    hud.classList.remove('hidden');
    game.reset();
    game.lock();
  });

  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && game.active && !game.gameOver && !game.paused) {
      game.pause();
      pause.classList.remove('hidden');
      hud.classList.add('hidden');
    }
  });

  game.onGameOver = (stats) => {
    hud.classList.add('hidden');
    death.classList.remove('hidden');
    document.querySelector('#death-time').textContent = new Date(stats.time * 1000).toISOString().slice(14, 19);
    document.querySelector('#death-kills').textContent = game.enemies.total - stats.enemies;
    document.exitPointerLock?.();
  };

  game.onHud = (stats) => {
    document.querySelector('#hp').textContent = Math.ceil(stats.hp);
    document.querySelector('#hpbar').style.width = (stats.hp / game.player.maxHp * 100) + '%';
    document.querySelector('#armor').textContent = Math.ceil(stats.armor);
    document.querySelector('#armorbar').style.width = (stats.armor / game.player.maxArmor * 100) + '%';
    document.querySelector('#ammo').innerHTML = stats.mag + ' <small>/ ' + stats.reserve + '</small>';
    document.querySelector('#weapon-label').textContent = stats.weaponLabel;
    document.querySelector('#hit-confirm').classList.toggle('visible', stats.hitConfirm > 0);
    document.querySelector('#alert').textContent = stats.enemies ? ('HOSTILES DETECTED // ' + stats.enemies) : 'SECTOR SECURE';
    document.querySelector('#timer').textContent = stats.time;
    document.querySelector('#damage-vignette').style.opacity = Math.min(.8, stats.damageFlash * 2.8);
  };

  // Let the first renderer frames complete before revealing the deployment menu.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loading.classList.add('hidden');
    menu.classList.remove('hidden');
  }));
}
