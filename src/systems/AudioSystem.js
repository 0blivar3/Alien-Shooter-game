export class AudioSystem{
 init(){
  if(this.ctx)return;
  const Context=window.AudioContext||window.webkitAudioContext;
  if(Context){this.ctx=new Context();this.noiseBuffer=this.createNoiseBuffer();}
 }
 createNoiseBuffer(){
  if(!this.ctx)return null;
  const buffer=this.ctx.createBuffer(1,Math.floor(this.ctx.sampleRate*.22),this.ctx.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
  return buffer;
 }
 tone(frequency,duration,type='sawtooth',volume=.03,when=this.ctx?.currentTime||0){
  if(!this.ctx)return;
  const oscillator=this.ctx.createOscillator(),gain=this.ctx.createGain();
  oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,when);
  gain.gain.setValueAtTime(Math.max(.0001,volume),when);
  gain.gain.exponentialRampToValueAtTime(.001,when+duration);
  oscillator.connect(gain);gain.connect(this.ctx.destination);
  oscillator.start(when);oscillator.stop(when+duration);
 }
 noise(duration,volume,frequency,when=this.ctx?.currentTime||0){
  if(!this.ctx||!this.noiseBuffer)return;
  const source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),gain=this.ctx.createGain();
  source.buffer=this.noiseBuffer;filter.type='lowpass';filter.frequency.setValueAtTime(frequency,when);
  gain.gain.setValueAtTime(volume,when);gain.gain.exponentialRampToValueAtTime(.001,when+duration);
  source.connect(filter);filter.connect(gain);gain.connect(this.ctx.destination);
  source.start(when);source.stop(when+duration);
 }
 shot(weapon='rifle'){
  if(!this.ctx)return;
  const now=this.ctx.currentTime;
  if(weapon==='shotgun'){
   this.noise(.2,.22,1500,now);this.tone(58,.19,'triangle',.12,now);this.tone(92,.09,'sawtooth',.045,now+.015);
  }else if(weapon==='pistol'){
   this.noise(.085,.13,2600,now);this.tone(125,.09,'square',.045,now);
  }else{
   this.noise(.105,.14,3200,now);this.tone(88,.1,'sawtooth',.055,now);this.tone(48,.12,'triangle',.035,now);
  }
 }
 reload(weapon='rifle'){
  if(!this.ctx)return;
  const now=this.ctx.currentTime;
  const profile=weapon==='shotgun'?[420,285,520]:weapon==='pistol'?[510,330,610]:[380,240,470];
  this.tone(profile[0],.045,'square',.025,now);
  this.tone(profile[1],.055,'square',.022,now+.38);
  this.tone(profile[2],.065,'triangle',.025,now+.82);
 }
 click(){this.tone(160,.04,'square',.02);}
}
