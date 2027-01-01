import * as THREE from 'three';

const DIRECTIONS = [
  [1,0,1],[-1,0,1],[0,1,1],[0,-1,1],
  [1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]
];

class MinHeap {
  constructor(){this.items=[];}
  push(node,score){
    const item={node,score};this.items.push(item);
    let i=this.items.length-1;
    while(i>0){const p=(i-1)>>1;if(this.items[p].score<=score)break;this.items[i]=this.items[p];i=p;}
    this.items[i]=item;
  }
  pop(){
    if(!this.items.length)return null;
    const root=this.items[0],last=this.items.pop();
    if(this.items.length){
      let i=0;
      while(true){
        let child=i*2+1;if(child>=this.items.length)break;
        if(child+1<this.items.length&&this.items[child+1].score<this.items[child].score)child++;
        if(this.items[child].score>=last.score)break;
        this.items[i]=this.items[child];i=child;
      }
      this.items[i]=last;
    }
    return root;
  }
}

export class NavigationGrid {
  constructor(colliders,{min=-22,max=22,cellSize=.75,clearance=.78}={}){
    this.min=min;this.max=max;this.cellSize=cellSize;this.width=Math.ceil((max-min)/cellSize)+1;this.count=this.width*this.width;
    this.clearance=clearance;this.blocked=new Uint8Array(this.count);
    this.g=new Float32Array(this.count);this.parent=new Int32Array(this.count);this.closed=new Uint8Array(this.count);
    this.pathVersion=0;
    for(let z=0;z<this.width;z++)for(let x=0;x<this.width;x++){
      const wx=this.min+x*this.cellSize,wz=this.min+z*this.cellSize,index=this.index(x,z);
      this.blocked[index]=this.intersectsCollider(wx,wz,colliders,this.clearance)?1:0;
    }
  }
  index(x,z){return z*this.width+x;}
  coords(index){return [index%this.width,Math.floor(index/this.width)];}
  worldToCell(value){return Math.round((value-this.min)/this.cellSize);}
  cellToWorld(value){return this.min+value*this.cellSize;}
  inBounds(x,z){return x>=0&&z>=0&&x<this.width&&z<this.width;}
  intersectsCollider(x,z,colliders,radius){
    const rr=radius*radius;
    for(const b of colliders){
      const nx=THREE.MathUtils.clamp(x,b.minX,b.maxX),nz=THREE.MathUtils.clamp(z,b.minZ,b.maxZ);
      if((x-nx)*(x-nx)+(z-nz)*(z-nz)<rr)return true;
    }
    return false;
  }
  nearestWalkable(x,z){
    let cx=this.worldToCell(x),cz=this.worldToCell(z);
    if(!this.inBounds(cx,cz))return -1;
    const start=this.index(cx,cz);
    if(!this.blocked[start])return start;
    for(let radius=1;radius<=6;radius++){
      let best=-1,bestD=Infinity;
      for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==radius)continue;
        const nx=cx+dx,nz=cz+dz;if(!this.inBounds(nx,nz))continue;
        const id=this.index(nx,nz);if(this.blocked[id])continue;
        const d=dx*dx+dz*dz;if(d<bestD){bestD=d;best=id;}
      }
      if(best>=0)return best;
    }
    return -1;
  }
  heuristic(a,b){
    const [ax,az]=this.coords(a),[bx,bz]=this.coords(b);
    const dx=Math.abs(ax-bx),dz=Math.abs(az-bz);
    return Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz);
  }
  findPath(startX,startZ,targetX,targetZ){
    const start=this.nearestWalkable(startX,startZ),goal=this.nearestWalkable(targetX,targetZ);
    if(start<0||goal<0)return [];
    if(start===goal){
      const [x,z]=this.coords(goal);
      const tx=this.worldToCell(targetX),tz=this.worldToCell(targetZ);
      const exact=this.inBounds(tx,tz)&&!this.blocked[this.index(tx,tz)]&&this.index(tx,tz)===goal;
      return [new THREE.Vector3(exact?targetX:this.cellToWorld(x),0,exact?targetZ:this.cellToWorld(z))];
    }
    this.g.fill(Infinity);this.parent.fill(-1);this.closed.fill(0);
    const open=new MinHeap();this.g[start]=0;open.push(start,this.heuristic(start,goal));
    let found=false;
    while(open.items.length){
      const current=open.pop().node;
      if(this.closed[current])continue;
      if(current===goal){found=true;break;}
      this.closed[current]=1;
      const [x,z]=this.coords(current);
      for(const [dx,dz,cost] of DIRECTIONS){
        const nx=x+dx,nz=z+dz;if(!this.inBounds(nx,nz))continue;
        const next=this.index(nx,nz);if(this.blocked[next]||this.closed[next])continue;
        if(dx&&dz&&(this.blocked[this.index(x+dx,z)]||this.blocked[this.index(x,z+dz)]))continue;
        const score=this.g[current]+cost;
        if(score>=this.g[next])continue;
        this.g[next]=score;this.parent[next]=current;open.push(next,score+this.heuristic(next,goal));
      }
    }
    if(!found)return [];
    const nodes=[];let cursor=goal;
    while(cursor!==start&&cursor>=0){nodes.push(cursor);cursor=this.parent[cursor];}
    nodes.reverse();
    const points=[];
    for(let i=0;i<nodes.length;i++){
      const [x,z]=this.coords(nodes[i]);
      const previous=nodes[i-1],next=nodes[i+1];
      if(previous!==undefined&&next!==undefined){
        const [px,pz]=this.coords(previous),[nx,nz]=this.coords(next);
        if(Math.sign(x-px)===Math.sign(nx-x)&&Math.sign(z-pz)===Math.sign(nz-z))continue;
      }
      points.push(new THREE.Vector3(this.cellToWorld(x),0,this.cellToWorld(z)));
    }
    const [gx,gz]=this.coords(goal);
    const targetCellX=this.worldToCell(targetX),targetCellZ=this.worldToCell(targetZ);
    const targetIsWalkable=this.inBounds(targetCellX,targetCellZ)&&!this.blocked[this.index(targetCellX,targetCellZ)]&&this.index(targetCellX,targetCellZ)===goal;
    if(points.length){
      if(targetIsWalkable)points[points.length-1].set(targetX,0,targetZ);
    }else points.push(new THREE.Vector3(this.cellToWorld(gx),0,this.cellToWorld(gz)));
    return points;
  }
}
