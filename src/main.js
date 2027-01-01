import { Game } from './systems/Game.js';
const game=new Game(document.body);
const menu=document.querySelector('#menu'),hud=document.querySelector('#hud'),pause=document.querySelector('#pause');
document.querySelector('#deploy').addEventListener('click',()=>{menu.classList.add('hidden');hud.classList.remove('hidden');game.start();game.lock();});
document.querySelector('#resume').addEventListener('click',()=>{pause.classList.add('hidden');hud.classList.remove('hidden');game.resume();});
document.querySelector('#restart').addEventListener('click',()=>{pause.classList.add('hidden');hud.classList.remove('hidden');game.reset();game.lock();});
document.addEventListener('keydown',e=>{if(e.code==='Escape'&&game.active){game.pause();pause.classList.remove('hidden');hud.classList.add('hidden');}});
game.onHud=s=>{document.querySelector('#hp').textContent=Math.ceil(s.hp);document.querySelector('#hpbar').style.width=s.hp+'%';document.querySelector('#armor').textContent=Math.ceil(s.armor);document.querySelector('#armorbar').style.width=(s.armor*2)+'%';document.querySelector('#ammo').innerHTML=s.mag+' <small>/ '+s.reserve+'</small>';document.querySelector('#alert').textContent=s.enemies?('HOSTILES DETECTED // '+s.enemies):'SECTOR SECURE';document.querySelector('#timer').textContent=s.time;};