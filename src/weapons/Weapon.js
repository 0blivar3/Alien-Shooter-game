import * as THREE from 'three';

const LOADOUT={
 rifle:{key:'Digit1',name:'ASSAULT RIFLE',caliber:'5.56 NATO',magSize:30,reserve:120,damage:28,fireDelay:.105,reloadTime:1.25,range:34,spread:.008,pellets:1,noise:25,color:0xffd5a2,recoil:.14},
 shotgun:{key:'Digit2',name:'COMBAT SHOTGUN',caliber:'12 GAUGE',magSize:8,reserve:48,damage:9,fireDelay:.72,reloadTime:1.65,range:18,spread:.075,pellets:8,noise:30,color:0xffb56b,recoil:.34},
 pistol:{key:'Digit3',name:'SERVICE PISTOL',caliber:'.45 ACP',magSize:15,reserve:90,damage:22,fireDelay:.24,reloadTime:1.05,range:28,spread:.012,pellets:1,noise:18,color:0xa8e6ef,recoil:.22}
};

export class Weapon{
 constructor(game){
  this.game=game;this.loadout=LOADOUT;this.order=Object.keys(LOADOUT);
  this.states={
   rifle:{ammoType:'standard',standard:{mag:30,reserve:120},ap:{mag:20,reserve:40},cooldown:0,reloadRemaining:0},
   shotgun:{mag:8,reserve:48,cooldown:0,reloadRemaining:0},
   pistol:{mag:15,reserve:90,cooldown:0,reloadRemaining:0}
  };
  this.current='rifle';this.previousSwitchKeys=new Set();this.previousReload=false;this.previousAmmoToggle=false;
  this.tracers=[];this.impacts=[];this.ray=new THREE.Raycaster();this.hitConfirmTimer=0;this.recoil=0;
  this.flash=new THREE.PointLight(0xffb36b,0,7);this.game.scene.add(this.flash);
  this.weaponModel=new THREE.Group();this.game.player.root.add(this.weaponModel);this.models={};
  this.createWeaponModels();
 }
 get config(){return this.loadout[this.current];}
 get state(){return this.states[this.current];}
 get ammoState(){return this.current==='rifle'?this.state[this.state.ammoType]:this.state;}
 get mag(){return this.ammoState.mag;}
 get reserve(){return this.ammoState.reserve;}
 get reloadRemaining(){return this.state.reloadRemaining;}
 get label(){return this.config.name+' / '+(this.current==='rifle'&&this.state.ammoType==='ap'?'5.56 AP':this.config.caliber);}
 createWeaponModels(){
  const metal=new THREE.MeshStandardMaterial({color:0x303b3d,metalness:.82,roughness:.3});
  const dark=new THREE.MeshStandardMaterial({color:0x111719,metalness:.35,roughness:.55});
  const gripMat=new THREE.MeshStandardMaterial({color:0x20282a,roughness:.85});
  this.modelMaterials=[metal,dark,gripMat];
  const build=(id,length,width)=>{
   const group=new THREE.Group();group.position.set(.43,1.22,-.48);this.weaponModel.add(group);
   const part=(geometry,material,x,y,z,rx=0,ry=0,rz=0)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;group.add(mesh);return mesh;};
   part(new THREE.BoxGeometry(width,.16,length),metal,0,0,0);
   part(new THREE.BoxGeometry(width*.72,.12,length*.48),dark,0,.12,-length*.08);
   part(new THREE.BoxGeometry(width*.7,.25,.16),gripMat,0,-.17,.12,-.28);
   const barrelLength=id==='shotgun'?.42:id==='pistol'?.2:.32;
   part(new THREE.CylinderGeometry(id==='shotgun'?.045:.027,id==='shotgun'?.045:.027,barrelLength,8),dark,0,.015,-length*.5-barrelLength*.5,Math.PI/2);
   if(id!=='pistol')part(new THREE.BoxGeometry(.06,.07,.16),dark,0,.12,-.04);
   if(id==='shotgun')part(new THREE.BoxGeometry(width*.7,.19,.2),gripMat,0,-.13,.02);
   this.models[id]=group;
  };
  build('rifle',.68,.14);build('shotgun',.82,.2);build('pistol',.43,.12);
  this.updateModelSelection();
 }
 updateModelSelection(){
  for(const [id,model] of Object.entries(this.models))model.visible=id===this.current;
 }
 update(dt,keys,held,aim){
  this.hitConfirmTimer=Math.max(0,this.hitConfirmTimer-dt);
  const switchKey=['Digit1','Digit2','Digit3','KeyQ'].find(code=>keys.has(code)&&!this.previousSwitchKeys.has(code));
  if(switchKey&&this.state.reloadRemaining<=0){
   const index=switchKey==='KeyQ'?(this.order.indexOf(this.current)+1)%this.order.length:this.order.findIndex(id=>this.loadout[id].key===switchKey);
   if(index>=0){this.current=this.order[index];this.updateModelSelection();}
  }
  this.previousSwitchKeys=new Set(['Digit1','Digit2','Digit3','KeyQ'].filter(code=>keys.has(code)));
  const state=this.state,config=this.config;
  state.cooldown=Math.max(0,state.cooldown-dt);
  const ammoToggle=keys.has('KeyX')&&!this.previousAmmoToggle;this.previousAmmoToggle=keys.has('KeyX');
  if(ammoToggle&&this.current==='rifle'&&state.reloadRemaining<=0){state.ammoType=state.ammoType==='standard'?'ap':'standard';}
  const reloadPressed=keys.has('KeyR')&&!this.previousReload;this.previousReload=keys.has('KeyR');
  const ammo=this.ammoState,capacity=this.current==='rifle'&&state.ammoType==='ap'?20:config.magSize;
  if(reloadPressed&&ammo.mag<capacity&&ammo.reserve>0&&state.reloadRemaining<=0){state.reloadRemaining=config.reloadTime;this.game.audio.reload(this.current);}
  if(state.reloadRemaining>0){
   state.reloadRemaining=Math.max(0,state.reloadRemaining-dt);
   if(state.reloadRemaining===0){const amount=Math.min(capacity-ammo.mag,ammo.reserve);ammo.mag+=amount;ammo.reserve-=amount;}
  }
  if(held&&state.cooldown<=0&&state.reloadRemaining===0)this.fire(aim);
  this.recoil=Math.max(0,this.recoil-dt*2.8);
  for(const [id,model] of Object.entries(this.models)){if(id===this.current)model.position.z=-.48+this.recoil*.16;}
  this.flash.intensity=Math.max(0,this.flash.intensity-dt*500);
  this.updateEffects(dt,this.tracers);this.updateEffects(dt,this.impacts);
 }
 fire(aim){
  const config=this.config,state=this.state,ammo=this.ammoState;
  if(ammo.mag<=0){state.cooldown=.2;this.game.audio.click();return;}
  ammo.mag--;state.cooldown=config.fireDelay;
  const armorPiercing=this.current==='rifle'&&state.ammoType==='ap';
  this.game.audio.shot(this.current);
  this.game.enemies.emitNoise(this.game.player.position,config.noise);
  this.recoil=Math.min(.55,this.recoil+config.recoil);
  this.game.cameraKick=Math.min(.42,(this.game.cameraKick||0)+config.recoil*.45);
  this.flash.color.setHex(armorPiercing?0x9deaff:config.color);this.flash.intensity=config.pellets>1?22:15;
  const origin=this.game.player.position.clone().add(new THREE.Vector3(0,1.2,0));
  const target=aim.clone();target.y=1;const base=target.sub(origin).normalize();
  const right=new THREE.Vector3(-base.z,0,base.x),up=new THREE.Vector3().crossVectors(base,right).normalize();
  let hitSomething=false;
  for(let i=0;i<config.pellets;i++){
   const direction=base.clone();
   if(config.pellets>1)direction.addScaledVector(right,(Math.random()-.5)*config.spread*2).addScaledVector(up,(Math.random()-.5)*config.spread*2).normalize();
   else if(config.spread)direction.addScaledVector(right,(Math.random()-.5)*config.spread).normalize();
   this.ray.set(origin,direction);this.ray.far=config.range;
   const worldHit=this.ray.intersectObjects(this.game.world.occluders,false)[0];
   const enemyHit=this.ray.intersectObjects(this.game.enemies.meshes,false)[0];
   let end=origin.clone().addScaledVector(direction,config.range),hitType='miss',hitEnemy=null;
   if(worldHit&&(!enemyHit||worldHit.distance<enemyHit.distance)){
    end.copy(worldHit.point);hitType='world';
    const prop=worldHit.object;
    if(prop.userData.explosive&&!prop.userData.detonated){prop.userData.detonated=true;prop.visible=false;this.game.world.removeSolid(prop);this.game.enemies.detonate(worldHit.point,5.2,64,this.game.player);}\n    else if(prop.userData.electricalPanel&&!prop.userData.disabled){prop.userData.disabled=true;prop.visible=false;this.game.world.removeSolid(prop);if(prop.userData.indicator)prop.userData.indicator.visible=false;this.game.enemies.electrocute(worldHit.point,5.8,1.65);}
   }
   else if(enemyHit){
    end.copy(enemyHit.point);hitType='enemy';hitEnemy=enemyHit.object.userData.enemy;
    if(hitEnemy){
     const zone=enemyHit.object.userData.hitZone;
     const zoneMultiplier=zone==='head'?2:zone==='body'?1:.65;
     const ammoMultiplier=armorPiercing?(hitEnemy.type==='brute'?1.65:.82):1;
     const wasAlive=!hitEnemy.dead;
     hitEnemy.damage(config.damage*zoneMultiplier*ammoMultiplier,direction.clone().negate(),this.game.player.position,enemyHit.object);
     if(wasAlive){
      this.game.enemies.spawnBioImpact(end,hitEnemy,zone,direction);
      if(hitEnemy.dead)this.game.enemies.spawnDeathBurst(hitEnemy);
     }
     if(enemyHit.object.userData.severed){const detachedIndex=this.game.enemies.meshes.indexOf(enemyHit.object);if(detachedIndex>=0)this.game.enemies.meshes.splice(detachedIndex,1);}
     hitSomething=true;if(hitEnemy.dead)this.game.enemies.refresh();
    }
   }
   if(config.pellets===1||i<4)this.spawnTracer(origin,end,armorPiercing?0x9deaff:config.color);
   if(hitType!=='miss'&&(config.pellets===1||i<3))this.spawnImpact(end,hitType,hitEnemy,armorPiercing);
  }
  if(hitSomething)this.hitConfirmTimer=.14;
  this.flash.position.copy(origin).addScaledVector(base,.5);
 }
 spawnTracer(origin,end,color){
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,end]),new THREE.LineBasicMaterial({color,transparent:true,opacity:.9}));
  this.game.scene.add(line);this.tracers.push({object:line,life:.075,maxLife:.075});
  if(this.tracers.length>32)this.removeEffect(this.tracers.shift());
 }
 spawnImpact(position,type,enemy,armorPiercing){
  const color=type==='world'?0xffc477:armorPiercing?0x9deaff:enemy?.type==='spitter'?0x9bdf62:enemy?.type==='brute'?0xffbd69:0x9ee8c7;
  const points=[];const origin=position.clone();
  for(let i=0;i<3;i++){const direction=new THREE.Vector3(Math.random()-.5,Math.random()-.2,Math.random()-.5).normalize();points.push(origin.clone().addScaledVector(direction,.04),origin.clone().addScaledVector(direction,.22+Math.random()*.14));}
  const geometry=new THREE.BufferGeometry().setFromPoints(points);
  const material=new THREE.LineBasicMaterial({color,transparent:true,opacity:.95});
  const object=new THREE.LineSegments(geometry,material);this.game.scene.add(object);
  this.impacts.push({object,life:.16,maxLife:.16});
  if(this.impacts.length>24)this.removeEffect(this.impacts.shift());
 }
 updateEffects(dt,list){
  for(let i=list.length-1;i>=0;i--){
   const effect=list[i];effect.life-=dt;
   if(effect.life<=0){this.removeEffect(effect);list.splice(i,1);}
   else effect.object.material.opacity=effect.life/effect.maxLife;
  }
 }
 removeEffect(effect){this.game.scene.remove(effect.object);effect.object.geometry.dispose();effect.object.material.dispose();}
 dispose(){
  this.game.scene.remove(this.flash);
  for(const effect of [...this.tracers,...this.impacts])this.removeEffect(effect);
  this.tracers.length=0;this.impacts.length=0;
  for(const model of Object.values(this.models)){this.weaponModel.remove(model);model.traverse(object=>{if(object.geometry)object.geometry.dispose();});}
  this.game.player.root.remove(this.weaponModel);
  this.weaponModel.traverse(object=>{if(object.geometry)object.geometry.dispose();});
  for(const material of this.modelMaterials)material.dispose();
 }
}
