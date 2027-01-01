export class AudioSystem{
 init(){if(this.ctx)return;const C=window.AudioContext||window.webkitAudioContext;if(C)this.ctx=new C();}
 tone(f,d,type='sawtooth',volume=.03){if(!this.ctx)return;const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(volume,this.ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,this.ctx.currentTime+d);o.connect(g);g.connect(this.ctx.destination);o.start();o.stop(this.ctx.currentTime+d);}
 shot(){this.tone(100,.09,'sawtooth',.055);this.tone(48,.12,'triangle',.04);}reload(){this.tone(380,.06,'square');setTimeout(()=>this.tone(240,.07,'square'),700);}click(){this.tone(160,.04,'square',.02);}
}