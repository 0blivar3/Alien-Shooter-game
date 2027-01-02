import * as THREE from 'three';

const LOADOUT = {
 rifle: { key:'Digit1', name:'ASSAULT RIFLE', caliber:'5.56 NATO', magSize:30, reserve:120, damage:28, fireDelay:.105, reloadTime:1.25, range:34, spread:.008, pellets:1, noise:25, color:0xffd5a2 },
 shotgun: { key:'Digit2', name:'COMBAT SHOTGUN', caliber:'12 GAUGE', magSize:8, reserve:48, damage:9, fireDelay:.72, reloadTime:1.65, range:18, spread:.075, pellets:8, noise:30, color:0xffb56b },
 pistol: { key:'Digit3', name:'SERVICE PISTOL', caliber:'.45 ACP', magSize:15, reserve:90, damage:22, fireDelay:.24, reloadTime:1.05, range:28, spread:.012, pellets:1, noise:18, color:0xa8e6ef }
};

export class Weapon {
 constructor(game) {
  this.game=game;
  this.loadout=LOADOUT;
  this.order=Object.keys(LOADOUT);
  this.states={
   rifle:{mag:30,reserve:120,cooldown:0,reloadRemaining:0},
   shotgun:{mag:8,reserve:48,cooldown:0,reloadRemaining:0},
   pistol:{mag:15,reserve:90,cooldown:0,reloadRemaining:0}
  };
  this.current='rifle';
  this.previousSwitchKeys=new Set();
  this.previousReload=false;
  this.tracers=[];
  this.ray=new THREE.Raycaster();
  this.flash=new THREE.PointLight(0xffb36b,0,7);
  this.hitConfirmTimer=0;
  this.game.scene.add(this.flash);
 }
 get config(){return this.loadout[this.current];}
 get state(){return this.states[this.current];}
 get mag(){return this.state.mag;}
 get reserve(){return this.state.reserve;}
 get reloadRemaining(){return this.state.reloadRemaining;}
 get label(){return this.config.name+' / '+this.config.caliber;}
 update(dt,keys,held,aim) {
  this.hitConfirmTimer=Math.max(0,this.hitConfirmTimer-dt);
  const pressed=['Digit1','Digit2','Digit3','KeyQ'].find(code=>keys.has(code)&&!this.previousSwitchKeys.has(code));
  if(pressed&&this.state.reloadRemaining<=0){
   const next=pressed==='KeyQ'?(this.order.indexOf(this.current)+1)%this.order.length:this.order.findIndex(id=>this.loadout[id].key===pressed);
   if(next>=0)this.current=this.order[next];
  }
  this.previousSwitchKeys=new Set(['Digit1','Digit2','Digit3','KeyQ'].filter(code=>keys.has(code)));
  const state=this.state,config=this.config;
  state.cooldown=Math.max(0,state.cooldown-dt);
  const reloadPressed=keys.has('KeyR')&&!this.previousReload;
  this.previousReload=keys.has('KeyR');
  if(reloadPressed&&state.mag<config.magSize&&state.reserve>0&&state.reloadRemaining<=0){
   state.reloadRemaining=config.reloadTime;
   this.game.audio.reload();
  }
  if(state.reloadRemaining>0){
   state.reloadRemaining=Math.max(0,state.reloadRemaining-dt);
   if(state.reloadRemaining===0){const amount=Math.min(config.magSize-state.mag,state.reserve);state.mag+=amount;state.reserve-=amount;}
  }
  if(held&&state.cooldown<=0&&state.reloadRemaining===0)this.fire(aim);
  this.flash.intensity=Math.max(0,this.flash.intensity-dt*500);
  for(let i=this.tracers.length-1;i>=0;i--){
   const tracer=this.tracers[i];tracer.life-=dt;
   if(tracer.life<=0){this.game.scene.remove(tracer.line);tracer.line.geometry.dispose();tracer.line.material.dispose();this.tracers.splice(i,1);}
   else tracer.line.material.opacity=tracer.life/.075;
  }
 }
 fire(aim) {
  const config=this.config,state=this.state;
  if(state.mag<=0){state.cooldown=.2;this.game.audio.click();return;}
  state.mag--;state.cooldown=config.fireDelay;
  this.flash.color.setHex(config.color);this.flash.intensity=config.pellets>1?22:15;
  this.game.audio.shot();
  this.game.enemies.emitNoise(this.game.player.position,config.noise);
  const origin=this.game.player.position.clone().add(new THREE.Vector3(0,1.2,0));
  const target=aim.clone();target.y=1;
  const base=target.sub(origin).normalize();
  const right=new THREE.Vector3(-base.z,0,base.x);
  const up=new THREE.Vector3().crossVectors(base,right).normalize();
  let hitSomething=false;
  for(let i=0;i<config.pellets;i++){
   const direction=base.clone();
   if(config.pellets>1){
    const spreadX=(Math.random()-.5)*config.spread*2;
    const spreadY=(Math.random()-.5)*config.spread*2;
    direction.addScaledVector(right,spreadX).addScaledVector(up,spreadY).normalize();
   }else if(config.spread){
    direction.addScaledVector(right,(Math.random()-.5)*config.spread).normalize();
   }
   this.ray.set(origin,direction);this.ray.far=config.range;
   const worldHits=this.ray.intersectObjects(this.game.world.occluders,false);
   const enemyHits=this.ray.intersectObjects(this.game.enemies.meshes,false);
   const worldHit=worldHits[0],enemyHit=enemyHits[0];
   let end=origin.clone().addScaledVector(direction,config.range);
   if(worldHit&&(!enemyHit||worldHit.distance<enemyHit.distance))end.copy(worldHit.point);
   else if(enemyHit){
    end.copy(enemyHit.point);
    const enemy=enemyHit.object.userData.enemy;
    if(enemy){
     const zone=enemyHit.object.userData.hitZone;
     const multiplier=zone==='head'?2:zone==='body'?1:.65;
     enemy.damage(config.damage*multiplier,direction.clone().negate(),this.game.player.position);
     hitSomething=true;
     if(enemy.dead)this.game.enemies.refresh();
    }
   }
   if(config.pellets===1||i<4)this.spawnTracer(origin,end,config.color);
  }
  if(hitSomething)this.hitConfirmTimer=.14;
  this.flash.position.copy(origin).addScaledVector(base,.5);
 }
 spawnTracer(origin,end,color) {
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,end]),new THREE.LineBasicMaterial({color,transparent:true,opacity:.9}));
  this.game.scene.add(line);this.tracers.push({line,life:.075});
  if(this.tracers.length>32){
   const oldest=this.tracers.shift();this.game.scene.remove(oldest.line);oldest.line.geometry.dispose();oldest.line.material.dispose();
  }
 }
 dispose() {
  this.game.scene.remove(this.flash);
  for(const tracer of this.tracers){this.game.scene.remove(tracer.line);tracer.line.geometry.dispose();tracer.line.material.dispose();}
  this.tracers.length=0;
 }
}
