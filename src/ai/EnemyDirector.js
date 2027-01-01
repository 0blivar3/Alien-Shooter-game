import * as THREE from 'three';
class Enemy{
 constructor(scene,pos,heavy=false){this.scene=scene;this.hp=heavy?125:55;this.speed=heavy?1.25:2.15;this.radius=heavy?.68:.46;this.dead=false;this.root=new THREE.Group();this.root.position.copy(pos);scene.add(this.root);
 const shell=new THREE.MeshStandardMaterial({color:heavy?0x243c39:0x38504a,roughness:.32,metalness:.12}),dark=new THREE.MeshStandardMaterial({color:0x111b19,roughness:.2}),eye=new THREE.MeshStandardMaterial({color:0xff5942,emissive:0x9c2015,emissiveIntensity:2});
 const add=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.userData.enemy=this;this.root.add(o);return o;};
 add(new THREE.SphereGeometry(heavy?.72:.46,18,14),shell,0,.58,0).scale.set(1,1.1,1.35);add(new THREE.SphereGeometry(.29,14,12),dark,0,.78,-.43);for(const x of [-.15,.15])add(new THREE.SphereGeometry(.06,8,8),eye,x,.85,-.68);for(const x of [-.34,.34]){const limb=add(new THREE.CapsuleGeometry(.11,.55,3,6),shell,x,.27,.12);limb.rotation.z=x>0?-.5:.5;}
 }
 damage(v){this.hp-=v;if(this.hp<=0){this.dead=true;this.scene.remove(this.root);}}
 collides(x,z,colliders){const r=this.radius;for(const b of colliders){const nx=THREE.MathUtils.clamp(x,b.minX,b.maxX),nz=THREE.MathUtils.clamp(z,b.minZ,b.maxZ);if((x-nx)**2+(z-nz)**2<r*r)return true;}return false;}
 update(dt,target,colliders){if(this.dead)return;const delta=new THREE.Vector3().subVectors(target,this.root.position);delta.y=0;const distance=delta.length();if(distance<1.05||distance<.001)return;delta.normalize();const side=new THREE.Vector3(-delta.z,0,delta.x);const candidates=[delta,delta.clone().addScaledVector(side,.85).normalize(),delta.clone().addScaledVector(side,-.85).normalize(),side,side.clone().negate()];let chosen=null,best=-Infinity;for(const d of candidates){const nx=this.root.position.x+d.x*this.speed*dt,nz=this.root.position.z+d.z*this.speed*dt;if(this.collides(nx,nz,colliders))continue;const score=d.dot(delta)*2-Math.hypot(target.x-nx,target.z-nz)*.025;if(score>best){best=score;chosen=d;}}if(chosen){this.root.position.x+=chosen.x*this.speed*dt;this.root.position.z+=chosen.z*this.speed*dt;this.root.rotation.y=Math.atan2(chosen.x,chosen.z);}}
 dispose(){this.scene.remove(this.root);this.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});}
}
export class EnemyDirector{
 constructor(game){this.game=game;this.enemies=[];this.meshes=[];for(let i=0;i<12;i++){const a=i/12*Math.PI*2,r=12+(i%3)*2;this.enemies.push(new Enemy(game.scene,new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r-1),i%4===0));}this.refresh();}
 refresh(){this.meshes=[];for(const e of this.enemies)if(!e.dead)e.root.traverse(o=>{if(o.isMesh)this.meshes.push(o);});this.count=this.enemies.filter(e=>!e.dead).length;}
 find(mesh){return mesh?.userData?.enemy??null;}
 update(dt,pos,colliders=[]){for(const e of this.enemies)e.update(dt,pos,colliders);this.count=this.enemies.filter(e=>!e.dead).length;}
 dispose(){for(const e of this.enemies)e.dispose();this.enemies.length=0;this.meshes.length=0;}
}
