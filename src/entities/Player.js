import * as THREE from 'three';
export class Player{
 constructor(scene){this.hp=100;this.armor=50;this.radius=.48;this.position=new THREE.Vector3(0,0,15);this.velocity=new THREE.Vector3();this.root=new THREE.Group();scene.add(this.root);
 const armor=new THREE.MeshStandardMaterial({color:0x405055,metalness:.65,roughness:.4}),cloth=new THREE.MeshStandardMaterial({color:0x182226,roughness:.9}),visor=new THREE.MeshStandardMaterial({color:0x71cbd0,metalness:.7,roughness:.2,emissive:0x153b3e});
 const part=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;this.root.add(o);return o;};
 part(new THREE.CapsuleGeometry(.4,.7,5,8),armor,0,1.05,0);part(new THREE.SphereGeometry(.27,16,12),cloth,0,1.83,0);part(new THREE.BoxGeometry(.31,.1,.07),visor,0,1.86,-.25);part(new THREE.BoxGeometry(.2,.58,.24),cloth,-.45,1.05,0);part(new THREE.BoxGeometry(.2,.58,.24),cloth,.45,1.05,0);part(new THREE.BoxGeometry(.15,.17,.8),armor,.2,1.25,-.5);this.root.position.copy(this.position);}
 moveWithCollision(delta,colliders){
  const r=this.radius;
  const resolve=(axis)=>{for(const b of colliders){const nearX=THREE.MathUtils.clamp(this.position.x,b.minX,b.maxX),nearZ=THREE.MathUtils.clamp(this.position.z,b.minZ,b.maxZ);const dx=this.position.x-nearX,dz=this.position.z-nearZ;if(dx*dx+dz*dz<r*r){if(axis==='x'){this.position.x=dx===0?(this.position.x<(b.minX+b.maxX)/2?b.minX-r:b.maxX+r):nearX+Math.sign(dx)*r;}else{this.position.z=dz===0?(this.position.z<(b.minZ+b.maxZ)/2?b.minZ-r:b.maxZ+r):nearZ+Math.sign(dz)*r;}}}};
  this.position.x+=delta.x;resolve('x');this.position.z+=delta.z;resolve('z');
 }
 update(dt,keys,aim,colliders=[]){const d=new THREE.Vector3((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),0,(keys.has('KeyS')?1:0)-(keys.has('KeyW')?1:0));if(d.lengthSq())d.normalize();this.velocity.lerp(d.multiplyScalar(keys.has('ShiftLeft')?7.5:4.8),1-Math.exp(-dt*13));this.moveWithCollision(this.velocity.clone().multiplyScalar(dt),colliders);this.position.x=THREE.MathUtils.clamp(this.position.x,-21.5,21.5);this.position.z=THREE.MathUtils.clamp(this.position.z,-20.5,20.5);this.root.position.copy(this.position);if(aim)this.root.rotation.y=Math.atan2(aim.x-this.position.x,aim.z-this.position.z);}
 dispose(){this.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});}
}
