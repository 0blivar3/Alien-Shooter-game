import * as THREE from 'three';
export class Weapon{
 constructor(game){this.game=game;this.mag=30;this.reserve=120;this.cooldown=0;this.reloadRemaining=0;this.tracers=[];this.ray=new THREE.Raycaster();this.flash=new THREE.PointLight(0xffb36b,0,7);game.scene.add(this.flash);}
 update(dt,keys,held,aim){
  this.cooldown=Math.max(0,this.cooldown-dt);
  if(keys.has('KeyR')&&this.mag<30&&this.reserve>0&&this.reloadRemaining<=0){this.reloadRemaining=1.25;this.game.audio.reload();}
  if(this.reloadRemaining>0){this.reloadRemaining=Math.max(0,this.reloadRemaining-dt);if(this.reloadRemaining===0){const n=Math.min(30-this.mag,this.reserve);this.mag+=n;this.reserve-=n;}}
  if(held&&this.cooldown<=0&&this.reloadRemaining===0)this.fire(aim);
  this.flash.intensity=Math.max(0,this.flash.intensity-dt*500);
  for(let i=this.tracers.length-1;i>=0;i--){const t=this.tracers[i];t.life-=dt;if(t.life<=0){this.game.scene.remove(t.line);t.line.geometry.dispose();t.line.material.dispose();this.tracers.splice(i,1);}else t.line.material.opacity=t.life/.065;}
 }
 fire(aim){if(this.mag<=0){this.cooldown=.2;this.game.audio.click();return;}this.mag--;this.cooldown=.105;this.flash.intensity=15;this.game.audio.shot();const origin=this.game.player.position.clone().add(new THREE.Vector3(0,1.2,0)),target=aim.clone();target.y=1;const dir=target.sub(origin).normalize();this.ray.set(origin,dir);this.ray.far=34;const hits=this.ray.intersectObjects(this.game.enemies.meshes,false);let end=origin.clone().addScaledVector(dir,34);if(hits.length){end.copy(hits[0].point);const e=this.game.enemies.find(hits[0].object);if(e)e.damage(28);}const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,end]),new THREE.LineBasicMaterial({color:0xffd5a2,transparent:true,opacity:.9}));this.game.scene.add(line);this.tracers.push({line,life:.065});this.flash.position.copy(origin).addScaledVector(dir,.5);}
 dispose(){this.game.scene.remove(this.flash);for(const t of this.tracers){this.game.scene.remove(t.line);t.line.geometry.dispose();t.line.material.dispose();}this.tracers.length=0;}
}