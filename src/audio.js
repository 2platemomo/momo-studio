import { effectSource, connectEffects } from './effects.js';
export const presets = {
  Clean:{gain:0, low:0, high:0, drive:0, delay:0, mix:0},
  Trap:{gain:2, low:3, high:2, drive:0.12, delay:0.16, mix:0.12},
  'Boom Bap':{gain:1, low:4, high:-2, drive:0.2, delay:0, mix:0},
  Drill:{gain:2, low:2, high:3, drive:0.18, delay:0.2, mix:0.16},
  Rage:{gain:1, low:1, high:4, drive:0.45, delay:0.12, mix:0.1},
  'R&B':{gain:1, low:2, high:1, drive:0.04, delay:0.25, mix:0.2},
  Luxury:{gain:1, low:1, high:3, drive:0.04, delay:0.2, mix:0.12},
  Dark:{gain:1, low:3, high:-5, drive:0.16, delay:0.3, mix:0.22},
  Anime:{gain:1, low:-1, high:4, drive:0.06, delay:0.13, mix:0.1}
};
for(const preset of Object.values(presets))Object.assign(preset,{fadeIn:8,fadeOut:8,wet:1});
export const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));
export function encodeWav(channels, rate, bits=16) {
  if (![16,24].includes(bits) || !Number.isInteger(rate) || rate < 8000 || rate > 192000 || !channels.length || channels.length > 2 || !channels[0].length || channels.some(c=>c.length!==channels[0].length)) throw new Error('Invalid PCM format');
  const frames=channels[0].length, bytes=bits/8, length=frames*channels.length*bytes;
  const out=new ArrayBuffer(44+length), view=new DataView(out);
  const str=(offset,s)=>{for(let i=0;i<s.length;i++) view.setUint8(offset+i,s.charCodeAt(i));};
  str(0,'RIFF'); view.setUint32(4,36+length,true); str(8,'WAVE'); str(12,'fmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,channels.length,true);
  view.setUint32(24,rate,true); view.setUint32(28,rate*channels.length*bytes,true);
  view.setUint16(32,channels.length*bytes,true); view.setUint16(34,bits,true);
  str(36,'data'); view.setUint32(40,length,true);
  let p=44;
  for(let i=0;i<frames;i++) for(const channel of channels) {
    const x=Number.isFinite(channel[i])?clamp(channel[i],-1,1):0;
    if(bits===16) {view.setInt16(p,Math.round(x*(x<0?32768:32767)),true); p+=2;}
    else {const n=Math.round(x*(x<0?8388608:8388607)); view.setUint8(p++,n&255);view.setUint8(p++,(n>>8)&255);view.setUint8(p++,(n>>16)&255);}
  }
  return out;
}
export function peaks(buffer, count=180) {
  const data=buffer.getChannelData(0), result=[];
  for(let i=0;i<count;i++) {
    let peak=0;
    for(let j=Math.floor(i*data.length/count);j<Math.floor((i+1)*data.length/count);j++) peak=Math.max(peak,Math.abs(data[j]));
    result.push(Number.isFinite(peak)?peak:0);
  }
  return result;
}
export async function renderAudio(source, settings, options={}) {
  const start=clamp(options.start||0,0,Math.max(0,source.duration-0.01));
  const end=clamp(options.end||source.duration,start+0.001,source.duration);
  const rate=options.rate||source.sampleRate, duration=end-start;
  const channels=settings.double>0?2:Math.min(2,source.numberOfChannels);
  const speed=Math.pow(2,clamp(settings.pitch||0,-4,4)/12);
  const tail=Math.max(settings.mix>0 ? Math.min(2,settings.delay*4) : 0,settings.reverb>0?1.4:0);
  const ctx=new OfflineAudioContext(channels,Math.ceil((duration/speed+tail)*rate),rate);
  const prepared=effectSource(ctx,source,start,end,settings.stutter||0);
  const node=ctx.createBufferSource(); node.buffer=prepared.source;node.playbackRate.value=speed;
  const low=ctx.createBiquadFilter(); low.type='lowshelf'; low.frequency.value=180; low.gain.value=clamp(settings.low,-12,12);
  const high=ctx.createBiquadFilter(); high.type='highshelf'; high.frequency.value=3500; high.gain.value=clamp(settings.high,-12,12);
  const saturation=ctx.createWaveShaper();
  const drive=clamp(settings.drive,0,1), curve=new Float32Array(2048);
  for(let i=0;i<curve.length;i++){const x=i*2/(curve.length-1)-1;curve[i]=drive?Math.tanh(x*(1+drive*4))/Math.tanh(1+drive*4):x;}
  saturation.curve=curve; saturation.oversample='2x';
  const gain=ctx.createGain(), db=clamp(settings.gain,-18,6);
  const playDuration=duration/speed;
  const level=Math.pow(10,db/20),fadeIn=Math.min(clamp(settings.fadeIn??8,0,500)/1000,playDuration/3),fadeOut=Math.min(clamp(settings.fadeOut??8,0,500)/1000,playDuration/3);
  function envelope(param,volume){
    param.setValueAtTime(0,0);param.linearRampToValueAtTime(volume,fadeIn);
    param.setValueAtTime(volume,Math.max(fadeIn,playDuration-fadeOut));param.linearRampToValueAtTime(0,playDuration);
  }
  envelope(gain.gain,level);
  const limiter=ctx.createDynamicsCompressor(); limiter.threshold.value=-2;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=0.003;limiter.release.value=0.12;
  node.connect(low).connect(high).connect(saturation).connect(gain);
  const fxBus=ctx.createGain(),dry=ctx.createGain(),mix=clamp(settings.wet??1,0,1);
  fxBus.gain.value=mix;envelope(dry.gain,1-mix);node.connect(dry).connect(limiter);
  connectEffects(ctx,gain,settings,fxBus);fxBus.connect(limiter);limiter.connect(ctx.destination);
  if(settings.double>0){
    const delay=ctx.createDelay(.1),pan=ctx.createStereoPanner(),wet=ctx.createGain();
    delay.delayTime.value=.022;pan.pan.value=.8;wet.gain.value=clamp(settings.double,0,.4);
    gain.connect(delay).connect(pan).connect(wet).connect(fxBus);
  }
  if(settings.mix>0 && settings.delay>0) {
    const delay=ctx.createDelay(2), wet=ctx.createGain(), feedback=ctx.createGain();
    delay.delayTime.value=clamp(settings.delay,0.01,2);wet.gain.value=clamp(settings.mix,0,0.5);feedback.gain.value=0.2;
    gain.connect(delay);delay.connect(wet).connect(fxBus);delay.connect(feedback).connect(delay);
  }
  node.start(0,prepared.start,prepared.end-prepared.start);
  return ctx.startRendering();
}
export function bufferWav(buffer,bits=16) {
  return encodeWav(Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i)),buffer.sampleRate,bits);
}
export async function resample(buffer,rate) {
  if(buffer.sampleRate===rate) return buffer;
  const ctx=new OfflineAudioContext(Math.min(2,buffer.numberOfChannels),Math.ceil(buffer.duration*rate),rate);
  const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);node.start();
  return ctx.startRendering();
}