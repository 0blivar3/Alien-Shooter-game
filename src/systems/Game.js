import * as THREE from 'three';
import { createFacility } from '../world/Facility.js';
import { Player } from '../entities/Player.js';
import { EnemyDirector } from '../ai/EnemyDirector.js';
import { Weapon } from '../weapons/Weapon.js';
import { AudioSystem } from './AudioSystem.js';
export class Game{
 constructor(host){
  this.host=host;this.active=false;this.paused=false;this.elapsed=0;this.clock=new THREE.Clock();this.onHud=null;this.onGameOver=null;this.gameOver=false;this.damageOverlay=0;this.cameraKick=0;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x080e11);this.scene.fog=new THREE.FogExp2(0x10191c,.022);
  this.camera=new THREE.PerspectiveCamera(46,innerWidth/innerHeight,.1,150);
  this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;host.appendChild(this.renderer.domElement);
  this.audio=new AudioSystem();this.keys=new Set();this.mouse=new THREE.Vector2();this.raycaster=new THREE.Raycaster();this.shooting=false;
  addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
  addEventListener('keydown',e=>{this.keys.add(e.code);if(e.code==='F3'&&!e.repeat&&this.enemies)this.enemies.setDebugVisible(!this.enemies.debugGroup.visible);});addEventListener('keyup',e=>this.keys.delete(e.code));
  this.renderer.domElement.addEventListener('mousemove',e=>{this.mouse.x=e.clientX/innerWidth*2-1;this.mouse.y=-(e.clientY/innerHeight)*2+1;});
  this.renderer.domElement.addEventListener('mousedown',e=>{if(e.button===0)this.shooting=true;});addEventListener('mouseup',e=>{if(e.button===0)this.shooting=false;});
  this.renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());this.animate();
 }
 start(){this.resetWorld();this.active=true;this.paused=false;this.audio.init();this.clock.start();}
 reset(){this.resetWorld();this.active=true;this.paused=false;this.elapsed=0;this.clock.start();}
 resetWorld(){this.gameOver=false;if(this.world){this.scene.remove(this.world.group);this.world.dispose();}if(this.weapon)this.weapon.dispose();if(this.player){this.scene.remove(this.player.root);this.player.dispose();}if(this.enemies)this.enemies.dispose();this.world=createFacility(this.scene);this.player=new Player(this.scene);this.enemies=new EnemyDirector(this);this.weapon=new Weapon(this);this.elapsed=0;}
 lock(){this.renderer.domElement.requestPointerLock?.();}
 pause(){this.paused=true;document.exitPointerLock?.();}
 resume(){this.paused=false;this.lock();this.clock.getDelta();}
 aim(){this.raycaster.setFromCamera(this.mouse,this.camera);const p=new THREE.Vector3();this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p);return p;}
 update(dt){if(!this.active||this.paused||this.gameOver)return;this.elapsed+=dt;const aim=this.aim();this.player.update(dt,this.keys,aim,this.world.colliders);this.weapon.update(dt,this.keys,this.shooting,aim);this.enemies.update(dt,this.player.position,this.world.colliders,this.player,this.world.occluders);this.damageOverlay=Math.max(0,this.damageOverlay-dt);if(this.player.hitFlash>0)this.damageOverlay=Math.max(this.damageOverlay,this.player.hitFlash);if(this.player.hp<=0){this.gameOver=true;this.onGameOver?.({time:this.elapsed,enemies:this.enemies.count});}const p=this.player.position;this.cameraKick=Math.max(0,this.cameraKick-dt*1.9);this.camera.position.lerp(new THREE.Vector3(p.x,17+this.cameraKick,p.z+17),1-Math.exp(-dt*4));this.camera.lookAt(p.x,0,p.z);this.world.update(dt);this.onHud?.({hp:this.player.hp,armor:this.player.armor,damageFlash:this.damageOverlay,mag:this.weapon.mag,reserve:this.weapon.reserve,weaponLabel:this.weapon.label,hitConfirm:this.weapon.hitConfirmTimer,enemies:this.enemies.count,time:new Date(this.elapsed*1000).toISOString().slice(14,19)});}
 animate=()=>{requestAnimationFrame(this.animate);const dt=Math.min(this.clock.getDelta(),.04);this.update(dt);this.renderer.render(this.scene,this.camera);};
}