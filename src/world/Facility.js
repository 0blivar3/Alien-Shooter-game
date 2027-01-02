import * as THREE from 'three';

const standard=(color,roughness=.75,metalness=.2)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
export function createFacility(scene){
 const group=new THREE.Group();scene.add(group);
 const concrete=standard(0x354044,.92),steel=standard(0x69777a,.4,.8),dark=standard(0x121d20,.65,.55),floorMat=standard(0x222c30,.78,.35);
 const colliders=[],occluders=[],lights=[];
 const add=(geo,mat,x,y,z,shadow=true,solid=false)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;group.add(m);if(solid){occluders.push(m);const b=new THREE.Box3().setFromObject(m);m.userData.collider={minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z};colliders.push(m.userData.collider);}return m;};
 const floor=add(new THREE.PlaneGeometry(52,52),floorMat,0,0,0,false);floor.rotation.x=-Math.PI/2;
 const wall=(x,z,w,d,h=4)=>add(new THREE.BoxGeometry(w,h,d),concrete,x,h/2,z,true,true);
 wall(0,-22,46,1);wall(0,22,46,1);wall(-23,0,1,44);wall(23,0,1,44);wall(-10,-7,1,28);wall(10,7,1,28);wall(0,7,19,1);wall(0,-16,19,1);
 for(let i=0;i<8;i++){const x=-18+(i%4)*12,z=-17+Math.floor(i/4)*34;add(new THREE.BoxGeometry(2.3,1.7,2.2),steel,x,.85,z,true,true);add(new THREE.BoxGeometry(1.7,.12,1.6),dark,x,1.78,z);}
 const fuelMat=standard(0x8b492e,.48,.62);
 for(const [x,z] of [[-18,-4],[18,4],[-18,4],[18,-4]]){const barrel=add(new THREE.CylinderGeometry(.42,.42,1.15,12),fuelMat.clone(),x,.58,z,true,true);barrel.userData.explosive=true;barrel.userData.detonated=false;add(new THREE.CylinderGeometry(.44,.44,.08,12),steel,x,1.18,z,false);}

 // Exposed electrical distribution panels can be shot to release a short EMP pulse.\n for(const [x,z] of [[-20,12],[20,-12]]){const panel=add(new THREE.BoxGeometry(.72,1.15,.32),standard(0x34484a,.42,.68),x,.95,z,true,true);panel.userData.electricalPanel=true;panel.userData.disabled=false;const indicator=add(new THREE.BoxGeometry(.28,.12,.035),new THREE.MeshBasicMaterial({color:0x65e6e0}),x,.98,z-.18,false);panel.userData.indicator=indicator;}\n\n for(let x=-17;x<=17;x+=8){add(new THREE.BoxGeometry(2.1,2.4,1.2),dark,x,1.2,1.5,true,true);add(new THREE.BoxGeometry(1.7,.08,.9),steel,x,2.43,1.5);}
 for(let z=-18;z<=18;z+=9)add(new THREE.BoxGeometry(44,.2,.35),steel,0,3.8,z);
 for(const [x,z,c] of [[-16,-12,0x79d4d6],[16,-12,0xe35f49],[-16,13,0x79d4d6],[16,13,0xe35f49],[0,0,0xacc6c5]]){const l=new THREE.PointLight(c,26,16,2);l.position.set(x,3.2,z);group.add(l);lights.push(l);add(new THREE.BoxGeometry(1.4,.1,.3),new THREE.MeshBasicMaterial({color:c}),x,3.7,z,false);}
 const ambient=new THREE.HemisphereLight(0x91b5bb,0x151b1d,1.05);group.add(ambient);
 const sun=new THREE.DirectionalLight(0xc4d3d0,1.3);sun.position.set(-10,22,12);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-28;sun.shadow.camera.right=28;sun.shadow.camera.top=28;sun.shadow.camera.bottom=-28;group.add(sun);
 for(let z=-18;z<=18;z+=6){const pipe=add(new THREE.CylinderGeometry(.12,.12,44,10),steel,0,3.35,z,false);pipe.rotation.z=Math.PI/2;}
 const grid=new THREE.GridHelper(46,46,0x293b3e,0x1b292c);grid.position.y=.01;group.add(grid);
 const removeSolid=mesh=>{const oi=occluders.indexOf(mesh);if(oi>=0)occluders.splice(oi,1);const collider=mesh.userData.collider;if(collider){const ci=colliders.indexOf(collider);if(ci>=0)colliders.splice(ci,1);mesh.userData.collider=null;}};\n return {group,colliders,occluders,removeSolid,update(dt){const t=performance.now()*.001;lights[1].intensity=24+Math.sin(t*8)*2.8;lights[3].intensity=25+Math.sin(t*3.4)*1.5;},dispose(){group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});}};
}
