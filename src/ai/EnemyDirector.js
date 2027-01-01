import * as THREE from 'three';
class Enemy{
 constructor(scene,pos,heavy=false){this.scene=scene;this.hp=heavy?125:55;this.speed=heavy?1.25:2.15;this.dead=false;this.root=new THREE.Group();this.root.position.copy(pos);scene.add(this.root);
 const shell=new THREE.MeshStandardMaterial({color:heavy?0x243c39:0x38504a,roughness:.32,metalness:.12}),dark=new THREE.MeshStandardMaterial({color:0x111b19,roughness:.2}),eye=new THREE.MeshStandardMaterial({color:0xff5942,emissive:0x9c2015,emissiveIntensity:2});
 const add=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;this.root.add(o);return o;};
 add(new THREE.SphereGeometry(heavy?.72:.46,18,14),shell,0,.58,0).scale.set(1,1.1,1.35);add(new THREE.SphereGeometry(.29,14,12),dark,0,.78,-.43);for(const x of [-.15,.15])add(new THREE.SphereGeometry(.06,8,8),eye,x,.85,-.68);for(const x of [-.34,.34]){const limb=add(new THREE.CapsuleGeometry(.11,.55,3,6),shell,x,.27,.12);limb.rotation.z=x>0?-.5:.5;}
 }
 damage(v){this.hp-=v;if(this.hp<=0){this.dead=true;this.scene.remove(this.root);}}
 update(dt,target){if(this.dead)return;const d=new THREE.Vector3().subVectors(target,this.root.position);d.y=0;if(d.length()>1.1){d.normalize();this.root.position.addScaledVector(d,this.speed*dt);this.root.rotation.y=Math.atan2(d.x,d.z);}}
 dispose(){this.scene.remove(this.root);this.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});}
}
export class EnemyDirector{
 constructor(game){this.game=game;this.enemies=[];this.meshes=[];for(let i=0;i<12;i++){const a=i/12*Math.PI*2,r=12+(i%3)*2;this.enemies.push(new Enemy(game.scene,new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r-1),i%4===0));}this.refresh();}
 refresh(){this.meshes=[];for(const e of this.enemies)if(!e.dead)e.root.traverse(o=>{if(o.isMesh)this.meshes.push(o);});this.count=this.enemies.filter(e=>!e.dead).length;}
 find(mesh){return this.enemies.find(e=>{let found=false;e.root.traverse(o=>{if(o===mesh)found=true;});return found;});}
 update(dt,pos){let dirty=false;for(const e of this.enemies){const before=e.dead;e.update(dt,pos);if(!before&&e.dead)dirty=true;}if(dirty)this.refresh();this.count=this.enemies.filter(e=>!e.dead).length;}
 dispose(){for(const e of this.enemies)e.dispose();this.enemies.length=0;this.meshes.length=0;}
}