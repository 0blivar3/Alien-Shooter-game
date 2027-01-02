import * as THREE from 'three';
import { NavigationGrid } from './NavigationGrid.js';

const ARCHETYPES = {
 runner: { hp: 34, speed: 3.45, radius: .34, damage: 7, cooldown: .92, color: 0x526b55, scale: .78, range: 1.15 },
 stalker: { hp: 55, speed: 2.15, radius: .46, damage: 9, cooldown: 1.25, color: 0x38504a, scale: 1, range: 1.35 },
 brute: { hp: 145, speed: 1.18, radius: .72, damage: 21, cooldown: 1.7, color: 0x243c39, scale: 1.35, range: 1.65 },
 spitter: { hp: 48, speed: 1.55, radius: .43, damage: 12, cooldown: 2.25, color: 0x536044, scale: .96, range: 8.5 }
};

class Enemy {
 constructor(scene, pos, type = 'stalker') {
  this.scene = scene; this.type = type; this.stats = ARCHETYPES[type]; this.acidEnragedTimer = 0; this.acidLeakTimer = 0; this.acidLeakTick = .2; this.knockdownTimer = 0; this.burnTimer=0;this.burnTick=.45;
  Object.assign(this, { hp: this.stats.hp, speed: this.stats.speed, radius: this.stats.radius, attackDamage: this.stats.damage });
  this.attackCooldown = .4 + Math.random() * .8; this.attackWindup = 0; this.attackWindupMax = 0; this.attackFlash = 0; this.reactionTimer = 0; this.reactionDuration = .2;
  this.animTime = Math.random() * Math.PI * 2; this.dead = false; this.dying = false; this.deathTimer = 0; this.hitStun = 0; this.knockback = new THREE.Vector3(); this.corpseTimer = 0; this.corpseRemoved = false;
  this.path = []; this.pathIndex = 0; this.repathTimer = Math.random() * .35; this.lastGoal = new THREE.Vector3(Infinity,0,Infinity);
  this.squadIndex = 0; this.awareness = 'patrol'; this.reloadCheckTimer = Math.random()*.2; this.reloadPressureTimer = 0; this.underFireTimer = 0; this.coverCooldown = 0; this.threatPosition = new THREE.Vector3(); this.coverGoal = null; this.squadAlertCooldown = 0; this.tacticalCacheTimer = 0; this.tacticalCacheTarget = new THREE.Vector3(Infinity,0,Infinity); this.tacticalCachePosition = new THREE.Vector3(Infinity,0,Infinity); this.tacticalCachedGoal = null; this.homePosition = pos.clone(); this.patrolTarget = pos.clone(); this.lastKnownPosition = pos.clone(); this.searchTimer = 0; this.visionTimer = Math.random() * .2; this.noiseResponseCooldown = 0;
  this.losRaycaster = new THREE.Raycaster(); this.losOrigin = new THREE.Vector3(); this.losTarget = new THREE.Vector3(); this.losDirection = new THREE.Vector3(); this.losHits = [];
  this.root = new THREE.Group(); this.root.position.copy(pos); this.root.scale.setScalar(this.stats.scale); scene.add(this.root);
  this.corpseMaterials = []; this.detachedParts = [];
  const shell = new THREE.MeshStandardMaterial({ color: this.stats.color, roughness: .38, metalness: .1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101815, roughness: .24 });
  const eye = new THREE.MeshStandardMaterial({ color: type === 'spitter' ? 0xb9ff48 : 0xff5942, emissive: type === 'spitter' ? 0x5b9c16 : 0x9c2015, emissiveIntensity: 2.2 });
  this.shellMaterial = shell; this.legs = []; this.legBaseRotations = []; this.armorPlates = [];
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x,y,z); o.castShadow = true; o.userData.enemy = this; this.root.add(o); if (!this.corpseMaterials.includes(m)) this.corpseMaterials.push(m); return o; };
  const bulky = type === 'brute';
  const body = add(new THREE.SphereGeometry(bulky ? .78 : type === 'runner' ? .38 : .48, 18, 14), shell, 0, bulky ? .66 : .56, 0);
  body.scale.set(1, 1.1, 1.3); body.userData.hitZone = 'body'; this.bodyMesh = body;
  const head = add(new THREE.SphereGeometry(type === 'spitter' ? .34 : .28, 14, 12), dark, 0, .79, -.4);
  head.userData.hitZone = 'head'; this.headMesh = head;
  for (const x of [-.16,.16]) { const eyeMesh = add(new THREE.SphereGeometry(.065, 8, 8), eye, x, .86, -.65); eyeMesh.userData.hitZone = 'head'; }
  if(type==='runner'){
   for(let i=0;i<3;i++){const spine=add(new THREE.ConeGeometry(.105,.42,7),dark,0,.78+i*.12,.18+i*.22);spine.rotation.x=-.28;}
   for(const x of [-1,1]){const claw=add(new THREE.ConeGeometry(.075,.28,6),dark,x*.28,.22,-.36);claw.rotation.z=x*.5;}
  }else if(type==='stalker'){
   const jaw=add(new THREE.ConeGeometry(.19,.48,8),dark,0,.59,-.78);jaw.rotation.x=-Math.PI/2;
   const tail=add(new THREE.CapsuleGeometry(.075,.78,3,6),shell,0,.28,.62);tail.rotation.x=-.9;tail.rotation.z=.18;
   for(const x of [-1,1]){const horn=add(new THREE.ConeGeometry(.07,.34,7),shell,x*.22,.98,-.32);horn.rotation.z=x*.42;}
  }else if(type==='spitter'){
   add(new THREE.SphereGeometry(.25,12,10),eye,0,.45,-.55);
   for(const x of [-1,1]){const sac=add(new THREE.SphereGeometry(.19,10,8),eye,x*.34,.48,.18);sac.scale.set(.8,1.25,.8);}
   for(const x of [-.3,.3])add(new THREE.ConeGeometry(.12,.5,7),shell,x,.9,.2).rotation.z=x>0?-.55:.55;
  }
  const legCount = type === 'runner' ? 4 : 2;
  for (let i=0;i<legCount;i++) {
   const x = legCount === 4 ? (i<2 ? -.24 : .24) : (i===0 ? -.35 : .35);
   const z = legCount === 4 ? (i%2 ? .3 : -.12) : .1;
   const limb = add(new THREE.CapsuleGeometry(bulky?.17:.105, bulky?.65:.5, 3, 6), shell, x, .28, z);
   limb.rotation.z = x > 0 ? -.48 : .48; limb.userData.hitZone = 'limb'; limb.userData.partHealth = 16; this.legs.push(limb); this.legBaseRotations.push(limb.rotation.z);
  }
  if(type==='brute'){
   const armorMaterial=new THREE.MeshStandardMaterial({color:0x68766b,metalness:.72,roughness:.34,emissive:0x101a12});
   for(const side of [-1,1]){
    const plate=add(new THREE.BoxGeometry(.48,.3,.2),armorMaterial,side*.53,.98,-.08);
    plate.rotation.z=side*.16;plate.userData.hitZone='armor';plate.userData.armorHealth=38;this.armorPlates.push(plate);
   }
  }
  this.initialLegCount=this.legs.length;
  const warningColor = type === 'spitter' ? 0x9dff45 : type === 'brute' ? 0xff653d : 0xffb34d;
  this.attackIndicator = new THREE.Mesh(new THREE.RingGeometry(.78, 1, 40), new THREE.MeshBasicMaterial({ color: warningColor, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  this.attackIndicator.rotation.x = -Math.PI / 2; this.attackIndicator.visible = false; scene.add(this.attackIndicator);
 }
 damage(value, direction = null, sourcePosition = null, hitObject = null) {
  if (this.dead) return;
  if(sourcePosition&&this.type!=='brute'){this.threatPosition.copy(sourcePosition);this.underFireTimer=2.8;this.coverCooldown=Math.max(this.coverCooldown,.7);}
  if(this.type==='spitter'){this.acidEnragedTimer=Math.max(this.acidEnragedTimer,3.5);this.acidLeakTimer=Math.max(this.acidLeakTimer,3.8);}
  let appliedDamage=value;
  if(hitObject?.userData?.hitZone==='armor'&&!hitObject.userData.severed){
   hitObject.userData.armorHealth-=value;
   appliedDamage=value*.3;
   if(hitObject.userData.armorHealth<=0){this.severLimb(hitObject,direction);appliedDamage=value*.72;}
  }
  if(hitObject?.userData?.hitZone==='limb'&&!hitObject.userData.severed){
   hitObject.userData.partHealth-=value;
   if(hitObject.userData.partHealth<=0)this.severLimb(hitObject,direction);
  }
  const zone=hitObject?.userData?.hitZone;
  this.hitReactionZone=zone||'body';
  this.hp -= appliedDamage; this.attackFlash = .18;
  if(value>=22&&this.type!=='runner')this.knockdownTimer=Math.max(this.knockdownTimer,.28);
  this.hitStun = Math.max(this.hitStun,zone==='head'?.14:zone==='limb'?.12:.09);
  this.reactionDuration = zone==='head' ? .3 : zone==='limb' ? .26 : .2;
  this.reactionTimer = this.reactionDuration;
  if (this.attackWindup > 0) { this.attackWindup = 0; this.attackIndicator.visible = false; this.root.scale.setScalar(this.stats.scale); }
  if (direction) this.knockback.addScaledVector(direction, this.type === 'brute' ? 1.15 : 2.1);
  this.shellMaterial.emissive.setHex(0x7a2418); this.shellMaterial.emissiveIntensity = 1.8;
  if (this.hp <= 0) { this.dead = true; this.dying = true; this.deathTimer = .85; }
 }
 severLimb(mesh,direction){
  if(!mesh||mesh.userData.severed)return;
  this.root.updateMatrixWorld(true);
  const position=mesh.getWorldPosition(new THREE.Vector3());
  const quaternion=mesh.getWorldQuaternion(new THREE.Quaternion());
  const scale=mesh.getWorldScale(new THREE.Vector3());
  mesh.removeFromParent();this.scene.add(mesh);
  mesh.position.copy(position);mesh.quaternion.copy(quaternion);mesh.scale.copy(scale);
  mesh.material=this.shellMaterial.clone();mesh.material.transparent=true;mesh.material.depthWrite=false;
  mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.severed=true;mesh.userData.enemy=null;
  const velocity=(direction?.clone()||new THREE.Vector3(0,0,1)).multiplyScalar(1.35);
  velocity.y=2.2+Math.random()*.7;velocity.x+=(Math.random()-.5)*1.2;velocity.z+=(Math.random()-.5)*1.2;
  this.detachedParts.push({mesh,velocity,spin:new THREE.Vector3((Math.random()-.5)*9,(Math.random()-.5)*9,(Math.random()-.5)*9),life:4.2,maxLife:4.2});
  const index=this.legs.indexOf(mesh);if(index>=0){this.legs.splice(index,1);this.legBaseRotations.splice(index,1);}
 }
 updateDetachedParts(dt){
  for(let i=this.detachedParts.length-1;i>=0;i--){
   const part=this.detachedParts[i],mesh=part.mesh;part.life-=dt;
   part.velocity.y-=9.8*dt;mesh.position.addScaledVector(part.velocity,dt);
   mesh.rotation.x+=part.spin.x*dt;mesh.rotation.y+=part.spin.y*dt;mesh.rotation.z+=part.spin.z*dt;
   if(mesh.position.y<.055){mesh.position.y=.055;part.velocity.y=Math.abs(part.velocity.y)*.22;part.velocity.x*=.72;part.velocity.z*=.72;part.spin.multiplyScalar(.78);}
   if(part.life<.9)mesh.material.opacity=Math.max(0,part.life/.9);
   if(part.life<=0){this.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();this.detachedParts.splice(i,1);}
  }
 }
 collides(x,z,colliders) {
  for (const b of colliders) { const nx=THREE.MathUtils.clamp(x,b.minX,b.maxX), nz=THREE.MathUtils.clamp(z,b.minZ,b.maxZ); if ((x-nx)**2+(z-nz)**2<this.radius*this.radius) return true; }
  return false;
 }
 update(dt,target,colliders,player,director,occluders=[]) {
  this.updateDetachedParts(dt);
  if (this.dying) {
   director.setEnemyDebugVisible(this,false);
   this.deathTimer -= dt;
   const t = THREE.MathUtils.clamp(1 - this.deathTimer/.85, 0, 1);
   this.root.rotation.z = (this.type === 'runner' ? -.95 : this.type === 'brute' ? 1.05 : this.type === 'spitter' ? .72 : 1.3) * t;
   this.root.rotation.x = (this.type === 'spitter' ? -.55 : this.type === 'brute' ? .18 : 0) * t;
   if(this.type==='runner')this.root.rotation.y += dt*2.4;
   this.root.position.y = -.28*t;
   this.root.scale.set(this.stats.scale*(1-.22*t), this.stats.scale*(1-.78*t), this.stats.scale*(1-.22*t));
   if (this.deathTimer <= 0) {
    this.dying = false; this.corpseTimer = 4.5;
    for (const material of this.corpseMaterials) { material.transparent = true; material.depthWrite = false; }
   }
   return;
  }
  if (this.dead) {
   this.corpseTimer = Math.max(0, this.corpseTimer-dt);
   const opacity = THREE.MathUtils.clamp(this.corpseTimer/.9, 0, 1);
   for (const material of this.corpseMaterials) material.opacity = opacity;
   if (this.corpseTimer <= 0 && !this.corpseRemoved) { this.dispose(); this.corpseRemoved = true; }
   return;
  }
  this.animTime += dt * (this.type === 'runner' ? 12 : this.type === 'brute' ? 4 : 7);
  this.reactionTimer = Math.max(0,this.reactionTimer-dt);
  const reaction = this.reactionTimer > 0 ? Math.sin((this.reactionTimer/this.reactionDuration)*Math.PI) : 0;
  if (this.type === 'runner') this.bodyMesh.rotation.x = reaction*.48;
  else if (this.type === 'brute') this.bodyMesh.rotation.z = reaction*.22;
  else if (this.type === 'spitter') this.headMesh.rotation.z = reaction*.38;
  else this.headMesh.rotation.x = -reaction*.42;
  if (this.hitStun > 0) {
   this.hitStun = Math.max(0,this.hitStun-dt);
   this.root.position.addScaledVector(this.knockback,dt);
   this.knockback.multiplyScalar(Math.exp(-dt*10));
  }
  const attackProgress = this.attackWindupMax > 0 ? THREE.MathUtils.clamp(this.attackWindup / this.attackWindupMax, 0, 1) : 0;
  const attackPose = this.attackWindup > 0 ? Math.sin((1 - attackProgress) * Math.PI * .5) : 0;
  this.legs.forEach((leg,i)=>{ leg.rotation.x = Math.sin(this.animTime + i*Math.PI) * .28 + attackPose * (this.type === 'brute' ? -.42 : .22); leg.rotation.z = this.legBaseRotations[i] + Math.sin(this.animTime*.5+i)*.045 + attackPose * (i%2===0?-.12:.12); });
  if (this.attackWindup > 0) {
   this.attackIndicator.visible = true;
   if(this.type==='brute'){this.attackIndicator.position.set(this.root.position.x,.055,this.root.position.z);this.attackIndicator.scale.setScalar(1.35+attackProgress*.45);}
   else this.attackIndicator.position.set(target.x,.055,target.z);
   const pulse = .88 + Math.sin(this.animTime * 2.8) * .1;
   this.attackIndicator.scale.setScalar(pulse * (this.type === 'spitter' ? .8 : 1));
   this.attackIndicator.material.opacity = .35 + (1 - attackProgress) * .4;
   this.bodyMesh.rotation.x = (this.type === 'runner' ? -.65 : this.type === 'brute' ? -.22 : -.38) * attackPose;
   this.headMesh.rotation.x = this.type === 'spitter' ? -.55 * attackPose : .25 * attackPose;
  } else {
   this.attackIndicator.visible = false;
   const headHit=this.hitReactionZone==='head'?reaction:0,limbHit=this.hitReactionZone==='limb'?reaction:0;
   this.bodyMesh.rotation.x = this.type === 'runner' ? reaction*.48 : headHit?0:reaction*.12;
   this.bodyMesh.rotation.z = this.type === 'brute' ? reaction*.22 : limbHit?reaction*.16:0;
   this.headMesh.rotation.x = this.type === 'spitter' ? headHit*.75 : this.type === 'runner' ? headHit*.55 : -reaction*.42-headHit*.45;
   this.headMesh.rotation.z = this.type === 'spitter' ? reaction*.38+headHit*.4 : headHit*.35;
   if(limbHit)for(let i=0;i<this.legs.length;i++)this.legs[i].rotation.x+=Math.sin(i*Math.PI)*reaction*.35;
  }
  this.acidEnragedTimer=Math.max(0,this.acidEnragedTimer-dt);
  if(this.burnTimer>0){this.burnTimer=Math.max(0,this.burnTimer-dt);this.burnTick-=dt;if(this.burnTick<=0){this.burnTick=.55;this.hp-=3;if(this.hp<=0&&!this.dead){this.dead=true;this.dying=true;this.deathTimer=.85;director.spawnDeathBurst(this);director.refresh();}}}
  if(this.acidLeakTimer>0){this.acidLeakTimer=Math.max(0,this.acidLeakTimer-dt);this.acidLeakTick-=dt;if(this.acidLeakTick<=0){this.acidLeakTick=.72;director.spawnAcidLeak(this);}}
  this.knockdownTimer=Math.max(0,this.knockdownTimer-dt);
  this.root.rotation.z=this.knockdownTimer>0?Math.sin((this.knockdownTimer/.28)*Math.PI)*.34:0;
  this.noiseResponseCooldown=Math.max(0,this.noiseResponseCooldown-dt);this.reloadCheckTimer-=dt;this.reloadPressureTimer=Math.max(0,this.reloadPressureTimer-dt);this.underFireTimer=Math.max(0,this.underFireTimer-dt);this.coverCooldown=Math.max(0,this.coverCooldown-dt);this.squadAlertCooldown=Math.max(0,this.squadAlertCooldown-dt);this.tacticalCacheTimer=Math.max(0,this.tacticalCacheTimer-dt);
  this.root.position.y = Math.abs(Math.sin(this.animTime*2)) * (this.type==='brute'?.025:.055);
  this.attackCooldown=Math.max(0,this.attackCooldown-dt); this.attackFlash=Math.max(0,this.attackFlash-dt);
  if(this.attackFlash===0){this.shellMaterial.emissive.setHex(this.burnTimer>0?0xff5a16:this.type==='spitter'&&this.acidEnragedTimer>0?0x557d12:0x000000);this.shellMaterial.emissiveIntensity=this.burnTimer>0?1.5:this.type==='spitter'&&this.acidEnragedTimer>0?.8:0;}
  const delta=new THREE.Vector3(target.x-this.root.position.x,0,target.z-this.root.position.z), distance=delta.length();
  this.visionTimer-=dt;
  if(this.visionTimer<=0){
   this.visionTimer=.18+Math.random()*.08;
   if(distance<22&&this.hasLineOfSight(target,occluders)){
    this.lastKnownPosition.set(target.x,0,target.z);this.awareness='chase';this.searchTimer=5.5;director.alertSquad(this,target);
   }else if(this.awareness==='chase'){this.awareness='search';this.searchTimer=4;}
  }
  this.searchTimer=Math.max(0,this.searchTimer-dt);
  if(this.searchTimer===0&&(this.awareness==='search'||this.awareness==='investigate')){this.awareness='patrol';this.repathTimer=0;}
  if(this.reloadCheckTimer<=0){
   this.reloadCheckTimer=.22+Math.random()*.08;
   const weapon=director.game.weapon;
   if(weapon?.reloadRemaining>0&&distance<14&&this.hasLineOfSight(target,occluders)&&this.awareness!=='patrol'){
    this.reloadPressureTimer=Math.max(this.reloadPressureTimer,1.15);
    this.lastKnownPosition.set(target.x,0,target.z);
    this.repathTimer=Math.min(this.repathTimer,.08);
   }
  }
  const reloadPressure=this.reloadPressureTimer>0;
  const lostLegs=this.type==='runner'?this.initialLegCount-this.legs.length:0;
  const limbSpeed=this.type==='runner'?Math.max(.52,1-lostLegs*.16):1;
  const moveSpeed=this.speed*limbSpeed*(reloadPressure?(this.type==='runner'?1.3:this.type==='stalker'?1.2:this.type==='brute'?1.08:1.04):1)*(this.type==='spitter'&&this.acidEnragedTimer>0?1.12:1);
  const desiredRange=this.type==='spitter' ? (this.acidEnragedTimer > 0 ? 6.4 : 5.7) : this.stats.range*.78;
  if(this.awareness==='patrol'&&this.root.position.distanceTo(this.patrolTarget)<1.05){const angle=Math.random()*Math.PI*2,radius=2.2+Math.random()*3.2;this.patrolTarget.set(this.homePosition.x+Math.cos(angle)*radius,0,this.homePosition.z+Math.sin(angle)*radius);this.repathTimer=0;}
  if(this.underFireTimer<=0)this.coverGoal=null;
  if(this.coverCooldown<=0&&this.underFireTimer>0&&this.awareness!=='patrol'&&this.type!=='brute'){
   this.coverGoal=director.getCoverGoal(this,this.threatPosition,colliders,occluders);
   this.coverCooldown=this.coverGoal?1.25:.65;
  }
  const effectiveTarget=this.coverGoal??(this.awareness==='patrol'?this.patrolTarget:this.lastKnownPosition);
  const effectiveDistance=Math.hypot(effectiveTarget.x-this.root.position.x,effectiveTarget.z-this.root.position.z);
  this.repathTimer-=dt;
  if(this.repathTimer<=0||(this.path.length>0&&this.pathIndex>=this.path.length)){
   this.repathTimer=reloadPressure?.28+Math.random()*.12:.55+Math.random()*.25;
   let goalX=effectiveTarget.x,goalZ=effectiveTarget.z;
   if(this.coverGoal){goalX=this.coverGoal.x;goalZ=this.coverGoal.z;}
   else if(this.awareness==='chase'){
    const tactical=director.getTacticalGoal(this,target,desiredRange,occluders);
    goalX=tactical.x;goalZ=tactical.z;
   }
   this.path=director.navigation.findPath(this.root.position.x,this.root.position.z,goalX,goalZ);
   this.pathIndex=0;this.lastGoal.set(goalX,0,goalZ);director.updateDebugPath(this);
  }
  // Visibility is only needed near attack range or during an active windup.
  const needsVisibility=this.attackWindup>0 || distance<=this.stats.range+.75;
  const visible=needsVisibility ? this.hasLineOfSight(target,occluders) : false;
  if(this.attackWindup>0){
   this.attackWindup=Math.max(0,this.attackWindup-dt);
   if(this.attackWindup===0){
    this.attackIndicator.visible=false; this.root.scale.setScalar(this.stats.scale); this.attackWindupMax=0;
    if(visible){
     if(this.type==='spitter')director.spawnAcid(this.root.position,target);
     else if(this.type==='brute')director.spawnShockwave(this.root.position,2.85,this.attackDamage*.82,player);
     else if(this.type==='runner'&&distance<=this.stats.range+.55)player.takeDamage(this.attackDamage*1.3);
     else if(this.type==='stalker'&&distance<=this.stats.range+.35)player.takeDamage(this.attackDamage*(distance>1.05?1.28:1));
    }
   }
  }
  if(visible && distance<=this.stats.range && (this.type!=='spitter'||distance>=3.5)){
   if(this.attackCooldown<=0&&this.attackWindup<=0){
    this.attackCooldown=this.stats.cooldown*(this.type==='spitter' && this.acidEnragedTimer > 0 ? .82 : 1);
    this.attackWindupMax=this.type==='spitter'?(this.acidEnragedTimer>0?.62:.72):this.type==='brute'?.62:this.type==='runner'?.28:.4;
    this.attackWindup=this.attackWindupMax;
    this.root.scale.set(this.stats.scale*1.08,this.stats.scale*.9,this.stats.scale*1.08);
   }
   if(this.type!=='spitter'||distance>=desiredRange) return;
  }
  if(distance<.001 || this.hitStun>0 || this.knockdownTimer>0)return;
  while(this.pathIndex<this.path.length&&this.root.position.distanceToSquared(this.path[this.pathIndex])<.42*.42)this.pathIndex++;
  let waypoint=this.path[this.pathIndex];
  if(!waypoint){
   if(this.awareness==='investigate'&&effectiveDistance<1.15){this.awareness='search';this.searchTimer=Math.min(this.searchTimer,2.4);this.repathTimer=1;return;}
   if(this.awareness==='search'&&effectiveDistance<1.35){this.root.rotation.y+=dt*.8;return;}
   if(this.coverGoal&&effectiveDistance<.7){this.root.rotation.y=Math.atan2(this.threatPosition.x-this.root.position.x,this.threatPosition.z-this.root.position.z);return;}
   if(this.awareness==='patrol'){this.repathTimer=.55;return;}
   const goalDelta=new THREE.Vector3(effectiveTarget.x-this.root.position.x,0,effectiveTarget.z-this.root.position.z),side=new THREE.Vector3(-goalDelta.z,0,goalDelta.x);
   const candidates=[goalDelta,goalDelta.clone().addScaledVector(side,.85).normalize(),goalDelta.clone().addScaledVector(side,-.85).normalize(),side,side.clone().negate()];
   let chosen=null,best=-Infinity;
   for(const d of candidates){const nx=this.root.position.x+d.x*moveSpeed*dt,nz=this.root.position.z+d.z*moveSpeed*dt;if(this.collides(nx,nz,colliders))continue;const dist=Math.hypot(effectiveTarget.x-nx,effectiveTarget.z-nz),score=d.dot(goalDelta)*2-dist*.025;if(score>best){best=score;chosen=d;}}
   if(chosen){this.root.position.x+=chosen.x*moveSpeed*dt;this.root.position.z+=chosen.z*moveSpeed*dt;this.root.rotation.y=Math.atan2(chosen.x,chosen.z);}
   return;
  }
  const move=new THREE.Vector3(waypoint.x-this.root.position.x,0,waypoint.z-this.root.position.z);
  if(move.lengthSq()<.0001)return;
  move.normalize();
  move.add(director.getSeparation(this));
  if(move.lengthSq()>.0001)move.normalize();
  const nx=this.root.position.x+move.x*moveSpeed*dt,nz=this.root.position.z+move.z*moveSpeed*dt;
  if(!this.collides(nx,nz,colliders)){
   this.root.position.x=nx;this.root.position.z=nz;this.root.rotation.y=Math.atan2(move.x,move.z);
  }else{this.repathTimer=0;}
 }
 hasLineOfSight(target,occluders){
  if(!occluders.length)return true;
  this.losOrigin.set(this.root.position.x,.72,this.root.position.z);
  this.losTarget.set(target.x,.85,target.z);
  this.losDirection.subVectors(this.losTarget,this.losOrigin);
  const distance=this.losDirection.length();
  if(distance<.001)return true;
  this.losDirection.multiplyScalar(1/distance);
  this.losRaycaster.set(this.losOrigin,this.losDirection);
  this.losRaycaster.near=0;
  this.losRaycaster.far=Math.max(0,distance-.25);
  this.losHits.length=0;
  this.losRaycaster.intersectObjects(occluders,false,this.losHits);
  return this.losHits.length===0;
 }
 dispose(){for(const part of this.detachedParts){this.scene.remove(part.mesh);part.mesh.geometry.dispose();part.mesh.material.dispose();}this.detachedParts.length=0;this.scene.remove(this.attackIndicator);this.attackIndicator.geometry.dispose();this.attackIndicator.material.dispose();this.scene.remove(this.root);this.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});}
}

export class EnemyDirector {
 constructor(game){
  this.game=game;this.total=12;this.enemies=[];this.meshes=[];this.projectiles=[];this.acidPools=[];this.bioEffects=[];this.bioDecals=[];this.shockwaves=[];this.explosionLights=[];this.noiseCooldown=0;this.noiseRaycaster=new THREE.Raycaster();this.noiseOrigin=new THREE.Vector3();this.noiseDirection=new THREE.Vector3();this.noiseHits=[];this.tacticalRaycaster=new THREE.Raycaster();this.tacticalRayOrigin=new THREE.Vector3();this.tacticalRayDirection=new THREE.Vector3();this.tacticalHits=[];this.navigation=new NavigationGrid(game.world.colliders);this.debugGroup=new THREE.Group();this.debugGroup.visible=false;game.scene.add(this.debugGroup);this.debugItems=[];
  const composition=['stalker','runner','stalker','brute','runner','spitter','stalker','runner','stalker','spitter','brute','stalker'];
  composition.forEach((type,i)=>{const a=i/12*Math.PI*2,r=12+(i%3)*2;const enemy=new Enemy(game.scene,new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r-1),type);enemy.squadIndex=i;this.enemies.push(enemy);});
  for(const enemy of this.enemies){const material=new THREE.LineBasicMaterial({color:enemy.type==='spitter'?0xb9ff48:enemy.type==='brute'?0xff9b56:0x69dce0,transparent:true,opacity:.8});const line=new THREE.Line(new THREE.BufferGeometry(),material);this.debugGroup.add(line);const marker=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshBasicMaterial({color:material.color}));this.debugGroup.add(marker);this.debugItems.push({enemy,line,marker});}
  this.refresh();
 }
 refresh(){this.meshes=[];for(const e of this.enemies)if(!e.dead)e.root.traverse(o=>{if(o.isMesh)this.meshes.push(o);});this.count=this.enemies.filter(e=>!e.dead).length;}
 emitNoise(position,radius=24){
  if(this.noiseCooldown>0)return;this.noiseCooldown=.14;
  for(const enemy of this.enemies){
   if(enemy.dead||enemy.awareness==='chase'||enemy.noiseResponseCooldown>0)continue;
   const dx=enemy.root.position.x-position.x,dz=enemy.root.position.z-position.z,distanceSq=dx*dx+dz*dz;
   if(distanceSq>radius*radius)continue;
   const distance=Math.sqrt(distanceSq);if(distance<.001)continue;
   this.noiseOrigin.set(position.x,.65,position.z);this.noiseDirection.set(dx/distance,0,dz/distance);
   this.noiseRaycaster.set(this.noiseOrigin,this.noiseDirection);this.noiseRaycaster.near=0;this.noiseRaycaster.far=distance;
   this.noiseHits.length=0;this.noiseRaycaster.intersectObjects(this.game.world.occluders,false,this.noiseHits);
   if(distance>radius*Math.pow(.48,this.noiseHits.length))continue;
   enemy.lastKnownPosition.set(position.x,0,position.z);enemy.awareness='investigate';enemy.searchTimer=4.5;enemy.repathTimer=0;enemy.noiseResponseCooldown=1.1;
  }
 }
 setEnemyDebugVisible(enemy,visible){const item=this.debugItems.find(entry=>entry.enemy===enemy);if(item){item.line.visible=visible;item.marker.visible=visible;}}
 alertSquad(source,target){
  // Nearby allies receive a last-known-position report, not a live player position.
  for(const ally of this.enemies){
   if(ally===source||ally.dead||ally.dying||ally.awareness==='chase'||ally.squadAlertCooldown>0)continue;
   const dx=ally.root.position.x-source.root.position.x,dz=ally.root.position.z-source.root.position.z,distance=Math.hypot(dx,dz);
   if(distance>11||distance<.01)continue;
   this.noiseOrigin.set(source.root.position.x,.65,source.root.position.z);this.noiseDirection.set(dx/distance,0,dz/distance);
   this.noiseRaycaster.set(this.noiseOrigin,this.noiseDirection);this.noiseRaycaster.near=0;this.noiseRaycaster.far=distance;
   this.noiseHits.length=0;this.noiseRaycaster.intersectObjects(this.game.world.occluders,false,this.noiseHits);
   const effectiveRadius=11*Math.pow(.48,this.noiseHits.length);
   if(distance>effectiveRadius)continue;
   ally.lastKnownPosition.set(target.x,0,target.z);ally.awareness='investigate';ally.searchTimer=Math.max(ally.searchTimer,3.2);ally.repathTimer=0;ally.squadAlertCooldown=1.6;
  }
 }
 updateDebugPath(enemy){
  const item=this.debugItems.find(entry=>entry.enemy===enemy);if(!item)return;
  const points=[new THREE.Vector3(enemy.root.position.x,.12,enemy.root.position.z),...enemy.path.map(point=>new THREE.Vector3(point.x,.12,point.z))];
  item.line.geometry.dispose();item.line.geometry=new THREE.BufferGeometry().setFromPoints(points);
  const goal=enemy.path.length?enemy.path[enemy.path.length-1]:enemy.lastGoal;item.marker.position.set(goal.x,.18,goal.z);
 }
 setDebugVisible(visible){this.debugGroup.visible=visible;}
 getCoverGoal(enemy,threat,colliders,occluders){
  let best=null,bestScore=Infinity;const candidates=[];
  for(const box of colliders){
   const cx=(box.minX+box.maxX)*.5,cz=(box.minZ+box.maxZ)*.5,dx=cx-threat.x,dz=cz-threat.z,away=Math.hypot(dx,dz)||1;
   if(away>13)continue;const nx=dx/away,nz=dz/away;
   const extent=Math.abs(nx)*(box.maxX-box.minX)*.5+Math.abs(nz)*(box.maxZ-box.minZ)*.5;
   candidates.push({x:cx+nx*(extent+1.05),z:cz+nz*(extent+1.05)});
  }
  candidates.sort((a,b)=>Math.hypot(a.x-enemy.root.position.x,a.z-enemy.root.position.z)-Math.hypot(b.x-enemy.root.position.x,b.z-enemy.root.position.z));
  for(let i=0;i<Math.min(7,candidates.length);i++){
   const candidate=candidates[i],cell=this.navigation.nearestWalkable(candidate.x,candidate.z);if(cell<0)continue;
   const [cx,cz]=this.navigation.coords(cell),x=this.navigation.cellToWorld(cx),z=this.navigation.cellToWorld(cz);
   this.tacticalRayOrigin.set(x,.72,z);this.tacticalRayDirection.set(threat.x-x,.13,threat.z-z);const distance=this.tacticalRayDirection.length();if(distance<.1)continue;
   this.tacticalRayDirection.multiplyScalar(1/distance);this.tacticalRaycaster.set(this.tacticalRayOrigin,this.tacticalRayDirection);this.tacticalRaycaster.near=0;this.tacticalRaycaster.far=Math.max(0,distance-.3);
   const blocked=this.tacticalRaycaster.intersectObjects(occluders,false,this.tacticalHits).length>0;this.tacticalHits.length=0;if(!blocked)continue;
   const route=this.navigation.findPath(enemy.root.position.x,enemy.root.position.z,x,z);if(!route.length)continue;
   let routeLength=0,previous=enemy.root.position;for(const point of route){routeLength+=previous.distanceTo(point);previous=point;}
   const threatDistance=Math.hypot(x-threat.x,z-threat.z);
   const rangePenalty=Math.abs(threatDistance-5.5)*1.4;
   const score=routeLength+rangePenalty;
   if(score<bestScore){bestScore=score;best=new THREE.Vector3(x,0,z);}
  }
  return best;
 }
 getTacticalGoal(enemy,target,desiredRange,occluders){
  const dx=target.x-enemy.root.position.x,dz=target.z-enemy.root.position.z;
  const distance=Math.hypot(dx,dz)||1,forwardX=dx/distance,forwardZ=dz/distance;
  const sideX=-forwardZ,sideZ=forwardX;
  const side=(Math.floor(enemy.squadIndex/2)%2===0?1:-1);
  if(enemy.type==='brute'){
   return new THREE.Vector3(target.x-forwardX*1.05,0,target.z-forwardZ*1.05);
  }
  if(enemy.type==='runner'){
   const slot=(enemy.squadIndex%3)*.42;
   return new THREE.Vector3(target.x-sideX*side*(2.15+slot)-forwardX*.65,0,target.z-sideZ*side*(2.15+slot)-forwardZ*.65);
  }
  if(enemy.type==='stalker'){
   const phase=(enemy.squadIndex%3-1)*.72;
   return new THREE.Vector3(target.x+sideX*side*(3.1+phase)-forwardX*.8,0,target.z+sideZ*side*(3.1+phase)-forwardZ*.8);
  }
  // Cache expensive firing-lane searches until the player or this Spitter materially moves.
  if(enemy.tacticalCachedGoal&&enemy.tacticalCacheTimer>0&&enemy.tacticalCacheTarget.distanceToSquared(target)<1.5*1.5&&enemy.tacticalCachePosition.distanceToSquared(enemy.root.position)<1.1*1.1)return enemy.tacticalCachedGoal.clone();
  // Spitters score only firing positions with both line of sight and a complete A* route.
  let best=null,bestScore=Infinity;
  const base=Math.atan2(enemy.root.position.z-target.z,enemy.root.position.x-target.x);
  for(let i=0;i<6;i++){
   const angle=base+(i-2.5)*Math.PI/3;
   const radius=desiredRange+(i%2)*.65;
   const x=target.x+Math.cos(angle)*radius,z=target.z+Math.sin(angle)*radius;
   const cell=this.navigation.nearestWalkable(x,z);
   if(cell<0)continue;
   const [cx,cz]=this.navigation.coords(cell);
   const px=this.navigation.cellToWorld(cx),pz=this.navigation.cellToWorld(cz);
   this.tacticalRayOrigin.set(px,.72,pz);
   this.tacticalRayDirection.set(target.x-px,.13,target.z-pz);
   const rayDistance=this.tacticalRayDirection.length();
   if(rayDistance<.001)continue;
   this.tacticalRayDirection.multiplyScalar(1/rayDistance);
   this.tacticalRaycaster.set(this.tacticalRayOrigin,this.tacticalRayDirection);
   this.tacticalRaycaster.near=0;this.tacticalRaycaster.far=Math.max(0,rayDistance-.3);
   const blocked=this.tacticalRaycaster.intersectObjects(occluders,false,this.tacticalHits).length>0;
   this.tacticalHits.length=0;
   if(blocked)continue;
   const route=this.navigation.findPath(enemy.root.position.x,enemy.root.position.z,px,pz);
   if(!route.length)continue;
   let routeLength=0,previous=enemy.root.position;
   for(const point of route){routeLength+=previous.distanceTo(point);previous=point;}
   const score=routeLength+Math.abs(radius-desiredRange)*1.8;
   if(score<bestScore){bestScore=score;best=new THREE.Vector3(px,0,pz);}
  }
  if(best){enemy.tacticalCachedGoal=best.clone();enemy.tacticalCacheTarget.copy(target);enemy.tacticalCachePosition.copy(enemy.root.position);enemy.tacticalCacheTimer=1.35;return best;}
  const away=new THREE.Vector3(enemy.root.position.x-target.x,0,enemy.root.position.z-target.z);
  if(away.lengthSq()<.01)away.set(1,0,0);else away.normalize();
  const fallback=new THREE.Vector3(target.x+away.x*desiredRange,0,target.z+away.z*desiredRange);enemy.tacticalCachedGoal=fallback.clone();enemy.tacticalCacheTarget.copy(target);enemy.tacticalCachePosition.copy(enemy.root.position);enemy.tacticalCacheTimer=.65;return fallback;
 }
 getSeparation(enemy){
  const force=new THREE.Vector3();
  for(const other of this.enemies){
   if(other===enemy||other.dead||other.dying)continue;
   const dx=enemy.root.position.x-other.root.position.x,dz=enemy.root.position.z-other.root.position.z,d2=dx*dx+dz*dz;
   if(d2>0&&d2<1.65*1.65){const d=Math.sqrt(d2),strength=(1.65-d)/1.65;force.x+=dx/d*strength;force.z+=dz/d*strength;}
  }
  return force.multiplyScalar(1.25);
 }
 find(mesh){return mesh?.userData?.enemy??null;}
 igniteEnemy(enemy,duration=3.2){if(!enemy||enemy.dead)return;enemy.burnTimer=Math.max(enemy.burnTimer,duration);enemy.burnTick=Math.min(enemy.burnTick,.15);}
 electrocute(position,radius,duration=1.5){
  const radiusSq=radius*radius;
  for(const enemy of this.enemies){
   if(enemy.dead)continue;
   const dx=enemy.root.position.x-position.x,dz=enemy.root.position.z-position.z;
   if(dx*dx+dz*dz<=radiusSq){
    enemy.hitStun=Math.max(enemy.hitStun,duration);
    enemy.knockdownTimer=Math.max(enemy.knockdownTimer,Math.min(.55,duration*.42));
    enemy.attackWindup=0;enemy.attackIndicator.visible=false;enemy.root.scale.setScalar(enemy.stats.scale);
    enemy.knockback.set(dx,0,dz).normalize().multiplyScalar(.65);
   }
  }
  const geometry=new THREE.RingGeometry(.7,1,32),material=new THREE.MeshBasicMaterial({color:0x69e8e4,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false});
  const pulse=new THREE.Mesh(geometry,material);pulse.rotation.x=-Math.PI/2;pulse.position.set(position.x,.07,position.z);this.game.scene.add(pulse);
  this.shockwaves.push({mesh:pulse,life:.38,maxLife:.38,radius});
  if(this.shockwaves.length>8){const old=this.shockwaves.shift();this.game.scene.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.dispose();}
 }
 detonate(position,radius,damage,player){
  const radiusSq=radius*radius;
  const chainTargets=this.game.world.occluders.filter(prop=>prop.userData.explosive&&!prop.userData.detonated&&prop.position.distanceTo(position)<=radius*1.35);
  for(const prop of chainTargets){prop.userData.detonated=true;prop.visible=false;this.game.world.removeSolid(prop);}
  for(const prop of chainTargets)this.detonate(prop.position.clone(),radius,damage*.82,player);
  for(const enemy of this.enemies){if(enemy.dead)continue;const dx=enemy.root.position.x-position.x,dz=enemy.root.position.z-position.z,distSq=dx*dx+dz*dz;if(distSq<=radiusSq){const falloff=1-.45*Math.sqrt(distSq)/radius;enemy.damage(damage*falloff,new THREE.Vector3(dx,0,dz).normalize(),position);this.igniteEnemy(enemy,3.2);if(enemy.dead)this.spawnDeathBurst(enemy);}}
  const dx=player.position.x-position.x,dz=player.position.z-position.z,dist=Math.hypot(dx,dz);if(dist<radius)player.takeDamage(damage*.58*(1-.35*dist/radius));
  this.spawnShockwave(position,radius,0,player);
  const flash=new THREE.PointLight(0xff7138,18,radius*3,2);flash.position.set(position.x,1,position.z);this.game.scene.add(flash);this.explosionLights.push({light:flash,life:.22});
  if(this.explosionLights.length>6){const old=this.explosionLights.shift();this.game.scene.remove(old.light);}
 }
 updateExplosionLights(dt){for(let i=this.explosionLights.length-1;i>=0;i--){const effect=this.explosionLights[i];effect.life-=dt;effect.light.intensity=18*Math.max(0,effect.life/.22);if(effect.life<=0){this.game.scene.remove(effect.light);this.explosionLights.splice(i,1);}}}
 spawnShockwave(position,radius,damage,player){
  const dx=player.position.x-position.x,dz=player.position.z-position.z;
  if(dx*dx+dz*dz<radius*radius)player.takeDamage(damage);
  const geometry=new THREE.RingGeometry(.82,1,40);
  const material=new THREE.MeshBasicMaterial({color:0xff8a48,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false});
  const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=-Math.PI/2;mesh.position.set(position.x,.065,position.z);mesh.scale.setScalar(.45);this.game.scene.add(mesh);
  this.shockwaves.push({mesh,life:.42,maxLife:.42,radius});
  if(this.shockwaves.length>8){const old=this.shockwaves.shift();this.game.scene.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.dispose();}
 }
 updateShockwaves(dt){
  for(let i=this.shockwaves.length-1;i>=0;i--){const effect=this.shockwaves[i];effect.life-=dt;const t=1-effect.life/effect.maxLife;effect.mesh.scale.setScalar(.45+t*effect.radius);effect.mesh.material.opacity=.8*(1-t);if(effect.life<=0){this.game.scene.remove(effect.mesh);effect.mesh.geometry.dispose();effect.mesh.material.dispose();this.shockwaves.splice(i,1);}}
 }
 spawnAcid(origin,target){
  const material=new THREE.MeshBasicMaterial({color:0xb5ff42});
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),material);
  mesh.position.copy(origin);mesh.position.y=.72;this.game.scene.add(mesh);
  const direction=new THREE.Vector3(target.x-origin.x,0,target.z-origin.z).normalize();
  this.projectiles.push({mesh,velocity:direction.multiplyScalar(7.5),life:3,damage:12});
 }
 spawnAcidLeak(enemy){
  if(!enemy||enemy.dead)return;
  const position=enemy.root.position.clone();position.y=.34;
  this.spawnBioEffect(position,'spitter',4,.55,new THREE.Vector3(0,-.2,0));
  this.spawnBioDecal(enemy.root.position,'spitter',.72);
 }
 spawnBioImpact(position,enemy,zone,direction){
  const type=enemy?.type||'stalker';
  this.spawnBioEffect(position,type,zone==='head'?9:6,zone==='head'?1.25:1,direction);
  if(enemy)this.spawnBioDecal(enemy.root.position,type,zone==='head'?1.25:1);
 }
 spawnDeathBurst(enemy){
  const type=enemy?.type||'stalker';
  const position=enemy.root.position.clone();position.y+=.45;
  this.spawnBioEffect(position,type,14,1.6,new THREE.Vector3(0,1,0));
  this.spawnBioDecal(enemy.root.position,type,1.7);
 }
 spawnBioEffect(position,type,count=7,force=1,direction=null){
  const colors={runner:0x789b43,stalker:0x527b48,brute:0x354d32,spitter:0xa4d94a};
  const positions=new Float32Array(count*3),velocities=[];
  const base=direction?.clone().negate()||new THREE.Vector3(0,1,0);
  for(let i=0;i<count;i++){
   positions[i*3]=position.x;positions[i*3+1]=position.y;positions[i*3+2]=position.z;
   const velocity=new THREE.Vector3((Math.random()-.5)*3+base.x*.9,(Math.random()*.9+.25)*3,(Math.random()-.5)*3+base.z*.9).multiplyScalar(force);
   velocities.push(velocity);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const material=new THREE.PointsMaterial({color:colors[type]||colors.stalker,size:.105,transparent:true,opacity:.9,depthWrite:false,sizeAttenuation:true});
  const points=new THREE.Points(geometry,material);this.game.scene.add(points);
  this.bioEffects.push({points,velocities,life:.48,maxLife:.48});
  if(this.bioEffects.length>28){const old=this.bioEffects.shift();this.game.scene.remove(old.points);old.points.geometry.dispose();old.points.material.dispose();}
 }
 spawnBioDecal(position,type,scale=1){
  const colors={runner:0x536a31,stalker:0x354b2d,brute:0x202d20,spitter:0x789d25};
  const material=new THREE.MeshBasicMaterial({color:colors[type]||colors.stalker,transparent:true,opacity:.48,depthWrite:false,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(1,12),material);
  mesh.rotation.x=-Math.PI/2;mesh.rotation.z=Math.random()*Math.PI*2;
  const size=(.16+Math.random()*.1)*scale;mesh.scale.set(size,size*(.65+Math.random()*.45),1);
  mesh.position.set(position.x,.024,position.z);this.game.scene.add(mesh);
  this.bioDecals.push({mesh,life:10,maxLife:10});
  if(this.bioDecals.length>32){const old=this.bioDecals.shift();this.game.scene.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.dispose();}
 }
 updateBioEffects(dt){
  for(let i=this.bioEffects.length-1;i>=0;i--){
   const effect=this.bioEffects[i];effect.life-=dt;
   const attr=effect.points.geometry.attributes.position;
   for(let p=0;p<effect.velocities.length;p++){
    const velocity=effect.velocities[p];velocity.y-=7.5*dt;
    attr.array[p*3]+=velocity.x*dt;attr.array[p*3+1]+=velocity.y*dt;attr.array[p*3+2]+=velocity.z*dt;
    if(attr.array[p*3+1]<.06){attr.array[p*3+1]=.06;velocity.y=Math.abs(velocity.y)*.18;velocity.x*=.6;velocity.z*=.6;}
   }
   attr.needsUpdate=true;effect.points.material.opacity=.9*Math.max(0,effect.life/effect.maxLife);
   if(effect.life<=0){this.game.scene.remove(effect.points);effect.points.geometry.dispose();effect.points.material.dispose();this.bioEffects.splice(i,1);}
  }
  for(let i=this.bioDecals.length-1;i>=0;i--){
   const decal=this.bioDecals[i];decal.life-=dt;decal.mesh.material.opacity=.48*Math.min(1,decal.life/2);
   if(decal.life<=0){this.game.scene.remove(decal.mesh);decal.mesh.geometry.dispose();decal.mesh.material.dispose();this.bioDecals.splice(i,1);}
  }
 }
 updateProjectiles(dt,player,colliders){
  for(let i=this.projectiles.length-1;i>=0;i--){
   const p=this.projectiles[i],next=p.mesh.position.clone().addScaledVector(p.velocity,dt);p.life-=dt;
   const blocked=colliders.some(b=>next.x>=b.minX&&next.x<=b.maxX&&next.z>=b.minZ&&next.z<=b.maxZ);
   if(Math.hypot(next.x-player.position.x,next.z-player.position.z)<.62){player.takeDamage(p.damage);p.life=0;}
   else if(blocked){this.spawnAcidPool(p.mesh.position);p.life=0;}
   else p.mesh.position.copy(next);
   if(p.life<=0){this.game.scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();this.projectiles.splice(i,1);}
  }
  this.updateAcidPools(dt,player);
 }
 spawnAcidPool(position){
  if(this.acidPools.length>=8){const oldest=this.acidPools.shift();this.game.scene.remove(oldest.mesh);oldest.mesh.geometry.dispose();oldest.mesh.material.dispose();}
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.72,.82,.045,20),new THREE.MeshStandardMaterial({color:0x9bd52b,emissive:0x355d0c,emissiveIntensity:.8,transparent:true,opacity:.72,roughness:.32,metalness:.05,depthWrite:false}));
  mesh.position.set(position.x,.035,position.z);mesh.rotation.y=Math.random()*Math.PI*2;this.game.scene.add(mesh);
  this.acidPools.push({mesh,life:5,tick:.35});
 }
 updateAcidPools(dt,player){
  for(let i=this.acidPools.length-1;i>=0;i--){
   const pool=this.acidPools[i];pool.life-=dt;pool.tick-=dt;
   const fade=THREE.MathUtils.clamp(pool.life/.8,0,1);pool.mesh.material.opacity=.72*fade;
   const dx=player.position.x-pool.mesh.position.x,dz=player.position.z-pool.mesh.position.z;
   if(pool.tick<=0){pool.tick=.5;if(dx*dx+dz*dz<.72*.72)player.takeDamage(3);}
   if(pool.life<=0){this.game.scene.remove(pool.mesh);pool.mesh.geometry.dispose();pool.mesh.material.dispose();this.acidPools.splice(i,1);}
  }
 }
 update(dt,pos,colliders=[],player,occluders=[]){
  this.noiseCooldown=Math.max(0,this.noiseCooldown-dt);
  for(const e of this.enemies)e.update(dt,pos,colliders,player,this,occluders);
  this.updateBioEffects(dt);this.updateShockwaves(dt);this.updateExplosionLights(dt);
  this.updateProjectiles(dt,player,colliders);
  this.count=this.enemies.filter(e=>!e.dead).length;
 }
 dispose(){for(const effect of this.explosionLights){this.game.scene.remove(effect.light);}this.explosionLights.length=0;for(const effect of this.shockwaves){this.game.scene.remove(effect.mesh);effect.mesh.geometry.dispose();effect.mesh.material.dispose();}this.shockwaves.length=0;for(const effect of this.bioEffects){this.game.scene.remove(effect.points);effect.points.geometry.dispose();effect.points.material.dispose();}this.bioEffects.length=0;for(const decal of this.bioDecals){this.game.scene.remove(decal.mesh);decal.mesh.geometry.dispose();decal.mesh.material.dispose();}this.bioDecals.length=0;this.game.scene.remove(this.debugGroup);this.debugGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});this.debugItems.length=0;for(const e of this.enemies)e.dispose();for(const p of this.projectiles){this.game.scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();}this.projectiles.length=0;for(const pool of this.acidPools){this.game.scene.remove(pool.mesh);pool.mesh.geometry.dispose();pool.mesh.material.dispose();}this.acidPools.length=0;this.enemies.length=0;this.meshes.length=0;}
}
