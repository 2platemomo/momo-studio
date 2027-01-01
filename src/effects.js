export function effectSource(ctx,source,start,end,stutter) {
  if(!stutter)return {source,start,end};
  const rate=source.sampleRate,frames=Math.max(1,Math.floor((end-start)*rate));
  const out=ctx.createBuffer(Math.min(2,source.numberOfChannels),frames,rate);
  const grain=Math.floor(rate*.07),period=Math.floor(rate*.8),repeat=Math.round(1+stutter*3);
  for(let c=0;c<out.numberOfChannels;c++){
    const input=source.getChannelData(c),dest=out.getChannelData(c),offset=Math.floor(start*rate);
    for(let i=0;i<frames;i++){
      const pos=i%period,base=i-pos;
      let index=i;
      if(pos>=period-grain*repeat && base+period<frames)index=base+period-grain*repeat-1+(pos-(period-grain*repeat))%grain;
      const sample=input[Math.min(input.length-1,offset+Math.max(0,index))]||0;
      const edge=pos>=period-grain*repeat ? Math.min(1,(pos%grain)/32,(grain-pos%grain)/32) : 1;
      dest[i]=sample*edge;
    }
  }
  return {source:out,start:0,end:out.duration};
}
export function impulse(ctx,reverse=false) {
  const rate=ctx.sampleRate,length=Math.floor(rate*1.4),b=ctx.createBuffer(2,length,rate);
  let seed=12345;
  for(let c=0;c<2;c++){
    const d=b.getChannelData(c);
    for(let i=0;i<length;i++){
      seed=(seed*1664525+1013904223)>>>0;
      const t=i/length,v=(seed/4294967296*2-1)*Math.pow(1-t,3)*.35;
      d[reverse?length-1-i:i]=v;
    }
  }
  return b;
}
export function connectEffects(ctx,input,settings,destination) {
  let node=input;
  if(settings.telephone) {
    const high=ctx.createBiquadFilter();high.type='highpass';high.frequency.value=350;
    const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=3200;
    node.connect(high).connect(low);node=low;
  }
  if(settings.deess>0){
    const low=ctx.createBiquadFilter(),high=ctx.createBiquadFilter(),comp=ctx.createDynamicsCompressor(),sum=ctx.createGain();
    low.type='lowpass';high.type='highpass';low.frequency.value=6000;high.frequency.value=6000;
    comp.threshold.value=-10-settings.deess*24;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.08;
    node.connect(low).connect(sum);node.connect(high).connect(comp).connect(sum);node=sum;
  }
  if(settings.compression>0){
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-8-settings.compression*24;
    comp.ratio.value=2+settings.compression*6;comp.attack.value=.008;comp.release.value=.15;
    node.connect(comp);node=comp;
  }
  node.connect(destination);
  if(settings.reverb>0){
    const con=ctx.createConvolver(),wet=ctx.createGain();con.buffer=impulse(ctx,!!settings.reverse);
    wet.gain.value=Math.min(.5,settings.reverb);node.connect(con).connect(wet).connect(destination);
  }
}
