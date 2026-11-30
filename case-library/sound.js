'use strict';

function soundOutput(env, generator, labelText = '声音') {
  let ac = null, processor = null, on = false;
  let samples = new Float32Array(512);
  env.toggle(labelText,false,async enabled=>{
    on=enabled;
    if(!on){ac?.suspend().catch(()=>{});return;}
    try {
      if(!ac){
        ac=new AudioContext();
        processor=ac.createScriptProcessor(1024,0,1);
        processor.onaudioprocess=event=>{
          const out=event.outputBuffer.getChannelData(0);
          for(let i=0;i<out.length;i++)out[i]=clamp(generator(ac.sampleRate),-1,1);
          samples.set(out.subarray(0,samples.length));
        };
        processor.connect(ac.destination);
      }
      await ac.resume();
    } catch { env.status('浏览器未能开启声音。请确认页面已获准播放。'); }
  });
  env.dispose(()=>{processor?.disconnect();ac?.close().catch(()=>{});});
  return { get active(){return on&&ac?.state==='running';},get samples(){return samples;} };
}
function oscillatorBank(env, mode){
  const {c,w,h,mouse}=env;
  const randomSet=()=>Array.from({length:3},()=>400+600*Math.random());
  let frequencies=randomSet();
  const shape = mode==='oscillatorTypes'?env.select('波形',[['0','正弦'],['1','方波'],['2','三角'],['3','锯齿'],['4','反向锯齿']]):null;
  if(mode==='additive')env.button('随机频率',()=>{frequencies=randomSet();});
  const oscillate=(p,type)=>{
    const u=(p%TAU+TAU)%TAU/TAU;
    return [Math.sin(p),u<.5?1:-1,1-4*Math.abs(u-.5),2*u-1,1-2*u][type];
  };
  const params = {x:Math.max(1,mouse.x),y:Math.max(1,mouse.y)};
  function engine(){
    const phases=[0,0,0];let mod=0;
    return (fs,individual)=>{
      const advance=f=>TAU*f/fs;
      if(mode==='additive'){
        let sum=0;
        for(let j=0;j<3;j++){phases[j]=(phases[j]+advance(frequencies[j]))%TAU;const v=.1*Math.sin(phases[j]);sum+=v;if(individual)individual[j]=v;}
        return sum;
      }
      mod=(mod+advance(params.y))%TAU;
      const freq=mode==='FM'?900+500*Math.sin(mod):mode==='soundBasics'?44100/(10*TAU):params.x;
      phases[0]=(phases[0]+advance(freq))%TAU;
      const wave=oscillate(phases[0],shape?Number(shape.value):0);
      if(mode==='AM')return wave*(.5+.5*Math.sin(mod))*.2;
      if(mode==='soundBasics')return wave*.22*clamp(params.x/w);
      return wave*.2;
    };
  }
  const output=soundOutput(env,engine());
  const waves=Array.from({length:mode==='additive'?4:1},()=>new Float32Array(512));
  const demo=engine(), part=[0,0,0];
  return {key(k){if(k===' '&&shape)shape.value=(Number(shape.value)+1)%5;if(k===' '&&mode==='additive')frequencies=randomSet();},draw(){
    params.x=Math.max(1,mouse.x);params.y=Math.max(1,mouse.y);
    flat(c,w,h,'#808080');
    for(let i=0;i<512;i++){
      const result=demo(44100,part);
      if(mode==='additive')for(let j=0;j<3;j++)waves[j][i]=part[j];
      waves.at(-1)[i]=result;
    }
    if(mode==='additive'){
      for(let j=0;j<3;j++)signal(c,waves[j],0,j*255,512,200,'#151515',5);
      signal(c,output.active?output.samples:waves[3],520,200,504,200,'#151515',3);
      label(c,'Σ  三个振荡器',535,433,'#fff');
    }else{
      signal(c,output.active?output.samples:waves[0],200,200,512,200,'#151515',4);
      const report=mode==='soundBasics'?'音量 '+clamp(params.x/w).toFixed(2):
        mode==='FM'?'载频 900 Hz  /  调制 '+params.y.toFixed(0)+' Hz':
        '频率 '+params.x.toFixed(0)+' Hz'+(mode==='AM'?'  /  调制 '+params.y.toFixed(0)+' Hz':'');
      label(c,report,205,445,'#fff');
    }
  }};
}
const oscillation = 'φ[n+1] = (φ[n] + 2πf/fₛ) mod 2π';
define('soundBasics','声音采样基础','移动鼠标的横坐标，并点击「声音」试听。','固定相位步长产生正弦波。横坐标只改变音量。',
  ['s[n] = A sin(n/10)', 'A = clamp(x/W, 0, 1)'],['对每个采样点推进计数器。','用横坐标按比例放大或缩小样本，并把样本画成波形。'],e=>oscillatorBank(e,'soundBasics'),'网页限制最大播放电平。');
define('oscillator','正弦振荡器','沿横向移动鼠标，听音高、看波形改变。','每个采样点推进相位。频率越高，单位时间内的相位循环次数越多。',
  [oscillation,'s[n] = A sin φ[n]'],['从横坐标读取频率。','保持相位连续，逐点合成输出。'],e=>oscillatorBank(e,'oscillator'));
define('oscillatorTypes','五种振荡波形','选择振荡器类型，或聚焦画布后按空格切换。','以相同归一化相位 u 生成不同波形。尖边使高次谐波更丰富。',
  [oscillation,'u = φ/(2π)','正弦 sin(2πu)；方波 sign(0.5−u)；三角 1−4|u−0.5|；锯齿 ±(2u−1)'],['按横坐标推进统一相位。','用所选波形函数计算每个输出样本。'],e=>oscillatorBank(e,'oscillatorTypes'));
define('AM','振幅调制 AM','横坐标改变载波，纵坐标改变调制。','把调制波从 [−1,1] 映射到 [0,1]，乘在载波上形成随时间变化的幅度。',
  ['m(t) = (1 + sin(2πfₘt))/2','s(t) = A·sin(2πf꜀t)·m(t)'],['推进载波和调制器相位。','以调制值乘载波，显示合成波形。'],e=>oscillatorBank(e,'AM'));
define('FM','频率调制 FM','纵向移动鼠标以改变调制频率。','瞬时频率在 400 到 1400 Hz 之间摆动。累加每个采样的相位，保持载波连续。',
  ['f꜀[n] = 900 + 500 sin φₘ[n]',oscillation,'s[n] = A sin φ꜀[n]'],['从纵坐标取调制频率。','用调制样本更新载波频率，再求正弦输出。'],e=>oscillatorBank(e,'FM'));
define('additiveSynthesis','三个振荡器相加','比较左侧三个分量与右侧总波形。可重新抽取频率。','每个振荡器有独立相位。把同一时刻的输出逐点相加，得到复合波形。',
  ['s[n] = Σⱼ Aⱼ sin φⱼ[n]',oscillation],['初始化三组随机频率。','同步推进各相位并对样本求和。'],e=>oscillatorBank(e,'additive'));

function pixelSound(env, scan){
  const {c,w,h,mouse}=env;
  const iw=scan?300:400,ih=scan?500:400;
  const pixels=new Uint8ClampedArray(iw*ih);
  const b=canvasBuffer(iw,ih), frame=b.createImageData(iw,ih);
  const mode=scan?null:env.select('缓冲纹理',[['a','平滑噪声 A'],['b','间隔脉冲 B'],['c','随机网格 C']]);
  let index=0,row=0, fade=false, previousMode='', t=0, paintClock=0;
  const rate=scan?env.range('扫描速度',-5,6,.15,2):null;
  const amplitudes=new Float32Array(30);
  const phases=new Float32Array(30);
  if(scan){
    env.toggle('逐帧淡出',false,on=>{fade=on;});
    env.button('清空',()=>pixels.fill(0));
    env.button('载入示例',()=>{for(let y=0;y<ih;y++)for(let x=0;x<iw;x++){
      const center=iw*(.5+.32*Math.sin(y*.017));
      if(Math.abs(x-center)<8||Math.abs(iw-x-center)<4)pixels[y*iw+x]=255;
    }});
  }
  function refresh(){
    if(scan){
      row=(row+rate.value+ih)%ih;
      if(fade)for(let i=0;i<pixels.length;i++)pixels[i]--;
      for(let k=0;k<30;k++){
        let sum=0;for(let x=0;x<10;x++)sum+=pixels[Math.floor(row)*iw+k*10+x];
        amplitudes[k]=sum/(255*10*30);
      }
      return;
    }
    const kind=mode.value;
    if(kind==='c'&&previousMode==='c')return;
    previousMode=kind;
    const period=Math.max(1,Math.round(mouse.x)), step=Math.max(1,Math.floor(20+Math.random()*65));
    const scale=Math.max(1,mouse.x*2.5);
    for(let i=0;i<pixels.length;i++){
      const x=i%iw,y=Math.floor(i/iw);
      pixels[i]=kind==='b'?(i%period===0?255:0):kind==='c'?(x%step===0||y%step===0?Math.random()*255:0):
        127+60*Math.sin(x*7/scale+Math.sin(y*9/scale+t*4))+44*Math.cos((x-y)*12/scale-t*3);
    }
  }
  const output=soundOutput(env, fs=>{
    if(!scan){const v=(pixels[index]/127.5-1)*.1;index=(index+1)%pixels.length;return v;}
    let value=0;
    for(let i=0;i<30;i++){phases[i]=(phases[i]+TAU*(30+i*100)/fs)%TAU;value+=Math.sin(phases[i])*amplitudes[i];}
    return value*.3;
  });
  function paint(p){
    if(!scan)return;
    for(let y=Math.max(0,Math.floor(p.y)-10);y<Math.min(ih,p.y+10);y++)for(let x=Math.max(0,Math.floor(p.x)-10);x<Math.min(iw,p.x+10);x++){
      const d=Math.hypot(p.x-x,p.y-y);if(d<10)pixels[y*iw+x]+=100*(1-d/10);
    }
  }
  return {down:paint,drag:paint,key(k){if(scan){if(k==='f')fade=!fade;if(k==='+')rate.value+=.15;if(k==='-')rate.value-=.15;}else if(['a','b','c'].includes(k)){mode.value=k;previousMode='';}},draw(dt,time){
    t=time;paintClock+=dt;if(paintClock>=1/60){refresh();paintClock%=1/60;}
    flat(c,w,h,scan?'#fff':'#000');
    for(let i=0;i<pixels.length;i++){const v=pixels[i];frame.data[4*i]=v;frame.data[4*i+1]=v;frame.data[4*i+2]=v;frame.data[4*i+3]=255;}
    b.putImageData(frame,0,0);c.drawImage(b.canvas,0,0);
    if(scan){line(c,{x:0,y:row},{x:iw,y:row},'#f00',2);for(let j=0;j<30;j++){c.fillStyle='#333';c.fillRect(350+j*18,235-amplitudes[j]*4000,12,amplitudes[j]*4000);}label(c,'扫描行的 30 个音量值',350,270);}
    else {const s=output.active?index:Math.floor(time*44100)%pixels.length;for(let i=0;i<12;i++){const k=(s-i+pixels.length)%pixels.length;dot(c,k%iw,Math.floor(k/iw),1.4,'red');}}
  }};
}
define('audioAndSoundBufferTogether','图像缓冲区直接发声','选择 A / B / C 图案，移动鼠标改变纹理并试听。','把二维像素按行展开成一串样本。同一内存既显示为灰度图，又按采样速率循环读取。',
  ['i = yW + x', 's[i] = 0.1(2I[i]/255 − 1)'],['生成纹理或间隔脉冲并写进灰度缓冲区。','音频逐样本读取，画面标出当前读指针。'],e=>pixelSound(e,false),'浏览器中的平滑纹理使用连续波近似原版噪声。');
define('imageDrawingAndSound','扫描线读图发声','在左侧黑色区域画几笔，再开启声音。','移动扫描线把当前行分成 30 段，平均亮度控制相应振荡器音量。',
  ['Aⱼ = Σ I(x,y扫描)/(255·10·30)，x 属于第 j 段','s(t) = 0.3 Σⱼ Aⱼ sin(2πfⱼt)，fⱼ = 30 + 100j Hz'],['圆形笔刷增加像素亮度。','扫描线每帧前进并循环。','按分组亮度混合 30 个音色分量。'],e=>pixelSound(e,true));

function microphone(env){
  let ac=null, stream=null, node=null, analyzer=null, busy=false;
  const input=new Float32Array(2048);
  env.button('启用麦克风',async()=>{
    if(busy||stream)return;
    busy=true;
    try {
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('unavailable');
      const source=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false}});
      if(env.isDisposed()){source.getTracks().forEach(t=>t.stop());return;}
      stream=source;ac=new AudioContext();await ac.resume();
      if(env.isDisposed())return;
      analyzer=ac.createAnalyser();analyzer.fftSize=input.length;
      node=ac.createMediaStreamSource(stream);node.connect(analyzer);
      env.status('麦克风已启用。');
    }catch{
      stream?.getTracks().forEach(t=>t.stop());stream=null;
      ac?.close().catch(()=>{});ac=null;
      env.status('无法读取麦克风，继续使用演示信号。可检查设备权限后重试。');
    }
    finally{busy=false;}
  });
  env.dispose(()=>{node?.disconnect();stream?.getTracks().forEach(t=>t.stop());ac?.close().catch(()=>{});});
  return {
    get rate(){return ac?.sampleRate||44100;},
    fill(t,f=220,volume=.16){
      if(analyzer)analyzer.getFloatTimeDomainData(input);
      else for(let i=0;i<input.length;i++){const p=TAU*f*(t*.2+i/44100);input[i]=volume*(Math.sin(p)+.18*Math.sin(2*p));}
      return input;
    }
  };
}
function rms(data){
  let power=0;for(const x of data)power+=x*x;
  return Math.sqrt(power/data.length);
}
function zeros(data,rate){
  let count=0;for(let i=1;i<data.length;i++)if((data[i]>0)!==(data[i-1]>0))count++;
  return count*rate/(2*data.length);
}
function estimatedPitch(data,rate){
  if(rms(data)<.009)return 0;
  const limit=Math.min(Math.floor(rate/65),data.length>>1);
  const min=Math.floor(rate/1400);
  const df=new Float32Array(limit+1);let sum=0;
  for(let delay=1;delay<=limit;delay++){
    let d=0;
    for(let i=0;i<512;i+=2)d+=(data[i]-data[i+delay])**2;
    sum+=d;df[delay]=sum?d*delay/sum:1;
  }
  for(let delay=min;delay<limit;delay++){
    if(df[delay]>.18)continue;
    while(delay<limit&&df[delay+1]<df[delay])delay++;
    return rate/delay;
  }
  return 0;
}
function fftMagnitude(data){
  const n=data.length, re=new Float32Array(n), im=new Float32Array(n);
  for(let i=0,j=0;i<n;i++){
    re[j]=data[i]*(.5-.5*Math.cos(TAU*i/(n-1)));
    let bit=n>>1;while(bit&&(j&bit)){j^=bit;bit>>=1;}j^=bit;
  }
  for(let size=2;size<=n;size<<=1)for(let off=0;off<n;off+=size)for(let j=0;j<size/2;j++){
    const a=off+j,b=a+size/2,wr=Math.cos(-TAU*j/size),wi=Math.sin(-TAU*j/size);
    const r=wr*re[b]-wi*im[b],v=wi*re[b]+wr*im[b];
    re[b]=re[a]-r;im[b]=im[a]-v;re[a]+=r;im[a]+=v;
  }
  return Float32Array.from(re.subarray(0,n/2),(r,k)=>2*Math.hypot(r,im[k])/n);
}
function microphoneAnalysis(env,kind){
  const {c,w,h}=env, mic=microphone(env);
  const test=env.range('演示音高',65,1200,1,220);
  let v=0, vs=0, p=0, ps=0, normal=true, replay=false, notes=[], cursor=0, phase=0, elapsed=0, hold=null, peakAge=null;
  if(kind==='autocorr')env.toggle('归一化',true,on=>{normal=on;});
  if(kind==='pitch2'){
    env.toggle('回放记录音高',false,on=>{replay=on;cursor=0;if(!on)notes=[];});
    soundOutput(env,fs=>{const n=notes[Math.floor(cursor)]||0;phase=(phase+TAU*n/fs)%TAU;return replay&&n?Math.sin(phase)*.15:0;},'播放合成声音');
  }
  if(kind==='simple')env.status('画布显示新版浏览器中的输入信号与 RMS，原程序把输入值写到控制台。');
  return { key(k){if(k==='n')normal=!normal;}, draw(dt,t){
    const data=mic.fill(t,test.value*(kind==='pitch2'?1+.22*Math.sin(t*2):1)), rate=mic.rate;
    flat(c,w,h,kind==='fft'?'#505014':'#fff');
    if(kind==='fft'){
      const spectrum=fftMagnitude(data.subarray(0,512));
      hold||=new Float32Array(spectrum.length);peakAge||=new Uint8Array(spectrum.length);
      for(let i=0;i<spectrum.length;i++){
        const v=spectrum[i]*(.9+i*.01);
        if(v>=hold[i]){hold[i]=v;peakAge[i]=0;}else if(++peakAge[i]>15){hold[i]*=.95;peakAge[i]=15;}
        const bar=clamp(v*12)*h*.58; c.fillStyle='#fbf4d1'; c.fillRect(110+i*3,h*.78-bar,2,bar);
        c.fillStyle='#fff4a1'; c.fillRect(110+i*3,h*.78-clamp(hold[i]*12)*h*.58,2,2);
      }
      label(c,'FFT 幅度与峰值保持  ·  '+(rate/512).toFixed(1)+' Hz / bin',110,h*.85,'#fff');return;
    }
    if(kind==='autocorr'){
      const source=data.subarray(0,512), result=new Float32Array(256);
      for(let k=0;k<result.length;k++)for(let i=0;i<256;i++)result[k]+=source[i]*source[i+k];
      const peak=Math.max(...Array.from(result,Math.abs))||1;
      if(normal)for(let i=0;i<result.length;i++)result[i]/=peak;
      signal(c,source,100,100,512,200,'#111',3,'#eee');signal(c,result,100,465,512,200,'#c03c30',normal?1:.12,'#eee');
      label(c,'波形',100,85);label(c,'自相关',100,450);return;
    }
    if(kind==='rms'){
      const x=rms(data), f=zeros(data,rate);
      v=lerp(v,x,.1);vs=lerp(vs,x,.01);p=lerp(p,f,.1);ps=lerp(ps,f,.01);
      for(const [j,amp,hz] of [[0,v,p],[1,vs,ps]]){
        const rgb='hsl('+map(hz,0,3000,0,360)+' 70% '+map(amp,0,.2,0,63)+'%)';
        c.fillStyle=rgb;c.fillRect(200+j*400,200,300,300);
        label(c,hz.toFixed(1)+' Hz   RMS '+amp.toFixed(3),200+j*400,540);
      }
      return;
    }
    let hz=kind==='simple'?0:estimatedPitch(data,rate);
    if(kind==='pitch2'){
      elapsed+=dt;
      if(replay){if(notes.length)cursor=(cursor+dt*60)%notes.length;hz=notes[Math.floor(cursor)]||0;}
      else if(elapsed>=1/60){notes.push(hz);if(notes.length>1800)notes.shift();elapsed%=1/60;}
    }
    signal(c,data.subarray(0,512),45,70,Math.min(512,w-70),200,'#161616',4,'#eee');
    label(c,kind==='simple'?'RMS '+rms(data).toFixed(4):hz.toFixed(1)+' Hz',45,360,'#201e1a',44);
    if(kind==='pitch2')label(c,(replay?'回放':'记录')+' · '+notes.length+' 帧',45,410,replay?'#161616':'#c02020');
  }};
}
const micNote='默认使用演示信号。允许麦克风访问后，算法可处理实际输入。';
define('simpleAudio','读取音频输入','启用麦克风或观察演示波形。','音频流以等间隔电压样本到达。RMS 给出一段样本的量级。',
  ['tₙ = n/fₛ','RMS = √(Σ x[n]²/N)'],['从麦克风读取一帧样本。','显示时域波形与均方根。'],e=>microphoneAnalysis(e,'simple'),'原版将采样回调信息写入控制台。网页同时显示波形。'+micNote);
define('audioRMSandZeroCrossingPitch','音量与过零音高','改变演示音高，或者对麦克风发声，比较两块颜色的响应速度。','能量控制亮度，符号改变次数估计频率并控制色相。两块使用不同的平滑速率。',
  ['RMS = √(Σ x[n]²/N)','f ≈ Z·fₛ/(2N)','v ← (1−α)v + αv新，α = 0.1 或 0.01'],['逐点统计能量和过零次数。','分别平滑两个量并映射成色相与亮度。'],e=>microphoneAnalysis(e,'rms'),micNote);
define('autoCorrelation','声音自相关','调整演示音高，查看下方自相关峰的间距。可切换归一化。','把信号与自己的延迟版本相乘求和。周期匹配时，结果出现峰值。',
  ['R[k] = Σᵢ x[i]x[i+k]','R归一[k] = R[k]/maxⱼ|R[j]|','周期 T ≈ k峰/fₛ'],['缓存 512 点。','改变延迟 k，计算相关值并可选归一化。'],e=>microphoneAnalysis(e,'autocorr'),micNote);
define('fftExample','FFT 实时频谱','改变演示音高，看能量移到不同频率柱。','快速傅里叶变换求出各分量。每一列对应固定频率，峰值保持一段时间后衰减。',
  ['X[k] = Σₙ x[n]w[n]e^(−2πikn/N)','fₖ = k·fₛ/N','峰值衰减：P ← 0.95P'],['取 512 个样本加窗。','用基 2 FFT 得到复数谱并取模。','画即时幅度与延迟衰减的峰值。'],e=>microphoneAnalysis(e,'fft'),micNote);
const pitchFormulas=['d[τ] = Σᵢ(x[i] − x[i+τ])²','d′[τ] = τ·d[τ]/Σⱼ₌₁…τ d[j]','f₀ ≈ fₛ/τ₀'];
define('pitchDetection','输入基频检测','调节演示音高或用麦克风发出持续单音。','寻找使波形与延迟副本最接近的周期。网页使用归一化差分估计基频。',
  pitchFormulas,['计算不同延迟的平方差。','从归一化曲线找到首个有效低谷，转换为 Hz。'],e=>microphoneAnalysis(e,'pitch'),'网页使用差分估算替代原版 Aubio。'+micNote);
define('pitchDetection2','记录并合成音高','记录一段声音，打开「回放记录音高」和「播放合成声音」。','把每帧测得的基频保存为时间序列，回放时按这个序列驱动正弦振荡器。',
  [...pitchFormulas,oscillation],['连续估计基频并记录到列表。','循环取记录值驱动振荡器，抑制无声帧。'],e=>microphoneAnalysis(e,'pitch2'),'网页使用差分估算替代原版 Aubio，最多记录最近约 30 秒。'+micNote);

function pitchPath(env){
  const {c,w,h}=env,mic=microphone(env);
  const control=env.range('演示音高',85,1000,1,250);
  let track=[{x:w/2,y:h/2}], follow={...track[0]}, last=0, heading=0, f=0;
  env.button('清空',()=>{track=[{x:w/2,y:h/2}];follow={...track[0]};last=0;heading=0;});
  return {draw(dt,t){
    const data=mic.fill(t,control.value*(1+.32*Math.sin(t*2.5)),.13), amp=rms(data);
    f=zeros(data,mic.rate);
    if(amp>.01&&f){
      const smooth=last?lerp(last,f,.03):f;
      heading+=map(smooth-last,-400,400,Math.PI,-Math.PI);
      const s=map(amp,.01,.04,.01,.5),p=track.at(-1);
      track.push({x:p.x+s*Math.cos(heading),y:p.y+s*Math.sin(heading)});
      last=smooth;if(track.length>7000)track.shift();
    }
    follow=mixPoint(follow,track.at(-1),.1);
    flat(c,w,h,'#fff'); c.save(); c.translate(w/2-follow.x,h/2-follow.y);poly(c,track);c.restore();
    label(c,last.toFixed(1)+' Hz',50,50,amp>.01?'#c00':'#111');label(c,'RMS '+amp.toFixed(3),50,80);
  }};
}
define('pitchDrawing','用音高走一条线','启用麦克风，改变发声的音高与音量。也可以先观察演示信号。','平滑后的音高变化用来转向，音量决定每一步长度。',
  ['f平滑 ← 0.97f平滑 + 0.03f新','Δθ = map(Δf, −400…400, π…−π)','P下一 = P + map(RMS, 0.01…0.04, 0.01…0.5)(cosθ, sinθ)'],['读取声音能量并估计音高。','超过门槛时累加转角和位移。','跟随线条末端调整视野。'],pitchPath,'网页使用课件代码中的过零检测分支。'+micNote);

function granular(env,kind){
  const {c,w,h,mouse}=env;
  const simple=kind==='basics', record=kind==='record';
  const defaults=[400,10,50,10,.01,.005,200];
  const fields=simple||record?[]:[
    env.range('中心频率',30,1800,10,400),env.range('频率散布',0,500,10,10),
    env.range('粒长 ms',1,160,1,50),env.range('粒长散布',0,80,1,10),
    env.range('单粒幅度',0,.12,.005,.01),env.range('幅度散布',0,.06,.001,.005),
    env.range('每秒颗粒',1,400,1,200)
  ];
  let clip=null, recording=null, stream=null, position=0, bank=[], count=0, lastTrace=new Float32Array(512);
  if(record){
    const decoded = async bytes => {
      const ac=new AudioContext();
      try { const a=await ac.decodeAudioData(bytes); clip={data:a.getChannelData(0),rate:a.sampleRate}; }
      finally{await ac.close();}
    };
    env.status('演示素材已就绪。可录音或导入音频。');
    env.file('音频','audio/*',f=>f.arrayBuffer().then(decoded).then(()=>env.status('读取成功，可调节读头。')).catch(()=>env.status('无法解码此音频。')));
    const stop=env.button('结束录音',()=>{if(recording?.state==='recording')recording.stop();});stop.disabled=true;
    const start=env.button('录制麦克风',async()=>{
      if(start.disabled)return;start.disabled=true;
      try{
        const media=await navigator.mediaDevices.getUserMedia({audio:true});
        if(env.isDisposed()){media.getTracks().forEach(t=>t.stop());return;}
        stream=media;recording=new MediaRecorder(stream);
        const parts=[];
        recording.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
        recording.onstop=async()=>{
          stream?.getTracks().forEach(t=>t.stop());stream=null;if(env.isDisposed())return;
          stop.disabled=true;start.disabled=false;
          try{await decoded(await new Blob(parts,{type:recording.mimeType}).arrayBuffer());env.status('录音已载入。');}
          catch{env.status('录音没有有效样本，请重试。');}
        };
        recording.start();stop.disabled=false;env.status('正在录音。'); 
      } catch{stream?.getTracks().forEach(t=>t.stop());stream=null;start.disabled=false;env.status('麦克风未获授权，可导入音频。');}
    });
    env.dispose(()=>{if(recording?.state==='recording')recording.stop();stream?.getTracks().forEach(t=>t.stop());});
    const rate=22050,n=rate*4;
    clip={rate,data:Float32Array.from({length:n},(_,i)=>.42*Math.sin(TAU*(180+40*Math.sin(i/rate))*i/rate)*Math.sin(Math.PI*i/n))};
  }
  function grain(fs){
    const [f,ds,ms,ml,amp,spread,gps]=fields.length?fields.map(x=>x.value):defaults;
    const center=simple?mouse.x:f, jitter=simple?mouse.y:ds;
    const density=simple?map(Math.sin(env.now),-1,1,3,300):record?36:gps;
    count+=density/fs;
    if(count>=1){
      count-=1;
      const duration=(simple?60:record?85:Math.max(1,ms+(Math.random()*2-1)*ml))/1000;
      const rate=record?clip.rate/fs:1;
      const start=record?(clamp(mouse.x/w+(Math.random()*2-1)*mouse.y/h*.25)*Math.max(0,clip.data.length-duration*clip.rate-1)):0;
      bank.push({age:0,len:Math.round(fs*duration),f:Math.max(1,center+(Math.random()*2-1)*jitter),gain:simple?.06:record?.22:Math.max(0,amp+(Math.random()*2-1)*spread),start,rate});
    }
    let value=0;
    for(let i=bank.length-1;i>=0;i--){
      const g=bank[i], u=g.age/g.len;
      const carrier=record?clip.data[Math.floor(g.start+g.age*g.rate)]||0:Math.sin(TAU*g.f*g.age/fs);
      value+=carrier*g.gain*Math.sin(Math.PI*u);
      if(++g.age>=g.len)bank.splice(i,1);
    }
    return value;
  }
  const output=soundOutput(env,grain);
  const keyboard='azsxd c fv gb hn jm'.replaceAll(' ','');
  return {key(k){
    const i=keyboard.indexOf(k);if(i<0||!fields.length)return;
    const field=fields[Math.floor(i/2)];field.value+=Number(field.field.step)*(i%2?-1:1);
  },draw(dt,t){
    flat(c,w,h,record?'#0b0b0b':'#fff');
    if(record){
      const width=w-100, stride=Math.max(1,Math.floor(clip.data.length/512));
      const skim=Float32Array.from({length:512},(_,i)=>clip.data[i*stride]||0);
      signal(c,skim,50,160,width,200,'#f5ead9',1,'#31312c');
      position=clamp(mouse.x/w);line(c,{x:50+position*width,y:160},{x:50+position*width,y:360},'#e35e43',2);
      label(c,'录音缓冲区与读头',50,130,'#fff');
    }
    if(output.active)lastTrace=output.samples;
    else for(let i=0;i<lastTrace.length;i++){const u=i/(lastTrace.length-1);lastTrace[i]=.16*Math.sin(Math.PI*u)*Math.sin(TAU*(3+Math.sin(t))*u);}
    signal(c,lastTrace,50,record?410:145,w-100,170,record?'#fff':'#222',4,record?'#272725':'#eee');
    label(c,output.active?'混合输出':'粒子包络示意 · 开启声音查看混合输出',50,record?618:350,record?'#fff':'#222');
  }};
}
const grainFormula='gᵢ(τ) = Aᵢ·sin(2πfᵢτ)·sin(πτ/Lᵢ)，0 ≤ τ ≤ Lᵢ';
define('granularBasics','粒子合成基础','移动鼠标调整粒子的频率或频率散布，再开启声音。','短音粒带时间包络。密度在 3 到 300 粒/秒之间随正弦变化，叠起来形成不同质感。',
  [grainFormula,'s(t) = Σᵢ gᵢ(t−tᵢ)','λ(t) = map(sin t, −1…1, 3…300)'],['估算当前音频块应生成多少粒。','给每粒取一个频率，并逐点叠加短包络。'],e=>granular(e,'basics'));
define('granularParams','粒子参数与随机范围','调整频率、粒长、音量、散布和密度。可用原键位 A/Z、S/X、D/C、F/V、G/B、H/N、J/M。','中心值控制每粒的典型属性，散布决定属性随机变化的范围。',
  [grainFormula,'fᵢ ∼ U(f中心−Δf, f中心+Δf)','Δ颗粒数 ≈ λN/fₛ'],['从中心值和散布抽取每粒参数。','加窗后安排起点并混合输出。'],e=>granular(e,'params'));
define('granularUI','带控制面板的粒子合成','逐个改变滑块，观察密度、音高和粒长的影响。','核心仍是多个带包络的短片段叠加，控制面板实时修改各粒的参数分布。',
  [grainFormula,'Lᵢ ∼ U(L中心−ΔL, L中心+ΔL)','s(t) = Σᵢ gᵢ(t−tᵢ)'],['读取控制面板各值。','以密度生成粒子，再叠加各粒的样本。'],e=>granular(e,'ui'),'用浏览器滑块替代 ofxUI。');
define('granularAudioRecord','录音粒子重组','录制或导入音频。开启声音，在画布上移动读头。','颗粒从录音中提取。横向移动选择起点，纵向移动扩大起点的随机范围。',
  ['kᵢ ≈ N·clamp(x/W + ε·y/H, 0, 1)','gᵢ[n] = x[kᵢ+n]·sin(πn/Lᵢ)','s[n] = Σᵢ gᵢ[n−nᵢ]'],['通过麦克风录制或读取本地文件。','从缓冲区分段抽取，并以包络淡入淡出。','将多个片段叠加。'],e=>granular(e,'record'),'无录音时使用演示信号。导入及录制数据留在浏览器。');

function gestures(env,kind){
  const {c,w,h}=env;let list=[], current=null;
  const sound=kind!=='gesture', loop=kind==='loop';
  const make=p=>({points:[{...p,t:0}],start:env.now,duration:0,index:0,phase:0,mp:0,frequency:0,mod:0});
  env.button('清空',()=>{list=[];current=null;});
  env.button('载入示例笔迹',()=>{const g=make(strokeExample(w,h)[0]);g.points=strokeExample(w,h);g.duration=g.points.at(-1).t;list.push(g);});
  if(sound)soundOutput(env,fs=>{
    let mix=0;
    for(const g of list){
      const p=g.points[g.index], a=g.points[0];
      if(!p||loop&&g.index===0)continue;
      g.mp=(g.mp+TAU*g.mod/fs)%TAU;
      const amount=loop?Math.min(1100,a.y*a.y*.013):300;
      g.phase=(g.phase+TAU*(g.frequency+amount*Math.sin(g.mp))/fs)%TAU;
      mix+=.19*Math.sin(g.phase);
    }
    return mix/Math.max(1,list.length);
  });
  return {
    down(p){current=make(p);},drag(p){if(current)current.points.push({...p,t:env.now-current.start});},
    up(){if(current?.points.length>1){current.duration=current.points.at(-1).t;current.start=env.now;list.push(current);}current=null;},
    draw(dt,t){
      flat(c,w,h,'#000');
      for(const g of [...list,...current?[current]:[]]){
        poly(c,g.points,'#fff');
        if(g===current)continue;
        const clock=(t-g.start)%Math.max(.01,g.duration+(loop?0:.3));
        let i=g.points.findIndex(p=>p.t>clock);i=i<0?g.points.length-1:Math.max(0,i-1);
        g.index=i;const p=g.points[i];
        g.frequency=lerp(g.frequency,loop?h-p.y:p.x,.125);
        g.mod=lerp(g.mod,loop?g.frequency/2:h-p.y,.125);
        if(loop){c.fillStyle='rgba(255,255,255,.2)';c.fillRect(w/2,g.points[0].y,w,(p.y-g.points[0].y)*2);}
        else dot(c,p.x,p.y,10,'#fff');
      }
      label(c,'笔迹 '+list.length,24,32,'#fff');
    }
  };
}
const pathFormula=['tᵢ = t事件 − t落笔','i(t) = max{i | tᵢ ≤ t回放}'];
define('gestureRecorder','手势记录与循环','画几笔再松手，观察每笔对应的小圆点。','每笔同时记录坐标和相对时间，按原节奏在各顶点之间移动。',
  [...pathFormula,'t回放 = (t − t起始) mod (T + 0.3)'],['落笔创建独立手势。','拖动记录位置和相对时刻。','松手后循环查找当前到达的顶点。'],e=>gestures(e,'gesture'));
define('gestureRecorderSound','手势记录与 FM 音色','开启声音后画几笔，比较不同位置与节奏的声音。','横坐标设定载频，倒置的纵坐标设定调制频率。位置目标经过平滑。',
  [...pathFormula,'f꜀ ← f꜀ + (x − f꜀)/8，fₘ ← fₘ + ((H−y)−fₘ)/8','f瞬时 = f꜀ + 300 sin φₘ'],['按时间回放各手势。','用当前坐标更新两个振荡器。','混合独立的手势音频。'],e=>gestures(e,'sound'));
define('loopRecorderSeq','循环手势音序器','打开声音，试着从不同的高度开始画。','笔迹连续循环。当前高度控制载频，起笔高度影响调制幅度。',
  [...pathFormula,'f꜀目标 = H−y，fₘ = f꜀/2','调制幅度 ∝ y起笔²'],['保存每笔的起点和时间序列。','无额外停顿地回放并更新 FM 声音。','矩形高度随当前点相对起笔的位置变化。'],e=>gestures(e,'loop'),'浏览器限制调制幅度与输出电平。');

function stepGrid(env,kind){
  const {c,w,h}=env;
  const cols=Math.floor(w/32),rows=Math.floor(h/32),grid=Array.from({length:cols},()=>new Uint8Array(rows));
  let column=0, elapsed=0, value=1, bit=1;
  const sequence=kind!=='grid', moving=kind==='mod';
  const bpm=sequence?env.range('BPM',40,480,10,220):null;
  let other=false;
  env.button('清空',()=>grid.forEach(a=>a.fill(0)));
  if(moving)env.toggle('编辑移动音符',false,on=>{other=on;});
  if(sequence){
    env.button('载入节奏',()=>{for(let x=0;x<cols;x++){grid[x].fill(0);if(x%2===0)grid[x][7+(x%10)]=moving&&x%4===0?2:1;}});
    const phases=new Float64Array(rows);
    soundOutput(env,fs=>{
      let sum=0, count=0;
      for(let y=0;y<rows;y++){
        if(!grid[column][y])continue;
        const f=440*2**((48+rows-1-y-69)/12);
        phases[y]=(phases[y]+TAU*f/fs)%TAU;sum+=Math.sin(phases[y]);count++;
      }
      return sum*.3/Math.max(count,4);
    });
  }
  function paint(p,select){
    const x=Math.floor(p.x/32), y=Math.floor(p.y/32);
    if(!grid[x]||y>=rows)return;
    if(select){bit=moving&&(other||p.button===2)?2:1;value=grid[x][y]&bit?0:bit;}
    grid[x][y]=(grid[x][y]&~bit)|value;
  }
  return {down:p=>paint(p,true),drag:p=>paint(p,false),key(k){if(k==='x')grid.forEach(a=>a.fill(0));if(bpm&&k==='a')bpm.value+=10;if(bpm&&k==='z')bpm.value-=10;},draw(dt){
    flat(c,w,h,sequence?'#fff':'#000');
    if(sequence){
      elapsed+=dt;
      const step=60/bpm.value;
      if(elapsed>=step){
        if(moving){
          const cells=grid[column], selected=[];
          for(let y=0;y<rows&&selected.length<2;y++)if(cells[y])selected.push([y,cells[y]]);
          for(const [y,flags] of selected){cells[y]&=~flags;if(flags&1)cells[(y+rows-1)%rows]|=1;if(flags&2)cells[(y+1)%rows]|=2;}
        }
        elapsed%=step;column=(column+1)%cols;
      }
      c.fillStyle='#f33';c.fillRect(column*32,0,32,h);
    }
    for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
      if(grid[x][y]&1){c.fillStyle=sequence?'#111':'#fff';c.fillRect(x*32,y*32,32,32);}
      if(grid[x][y]&2){c.fillStyle='#00e83a';c.fillRect(x*32+10,y*32+10,12,12);}
    }
    if(sequence)label(c,'BPM '+bpm.value,10,22,moving?'#1538c8':'#555');
  }};
}
define('grid','二维像素网格','点一格确定这笔是画白还是擦除，继续拖动填格。','把连续坐标整除格宽变成二维数组的列与行。',
  ['列 = ⌊x/32⌋，行 = ⌊y/32⌋','b₀ ← 1 − grid[列,行]'],['首个点反转该格并得到当前笔的状态。','拖过的其余格写入相同状态。'],e=>stepGrid(e,'grid'));
const sequencerFormulas=['每步时长 = 60/BPM','MIDI音高 n = 48 + 23−行','f = 440·2^((n−69)/12)'];
define('simpleStepSeq','步进音序器','点亮几个格子并开启声音。红柱经过开启的格子就发声。','列表示时间，行表示音高。播放指针按固定速度循环读取列。',
  sequencerFormulas,['记录哪些网格单元被打开。','按 BPM 每次进入下一列。','把当前列的 MIDI 音高转换为频率并叠加。'],e=>stepGrid(e,'sequence'));
define('simpleStepSeqMod','移动音符的步进音序器','普通笔和移动音符可以分别编辑。原版右键用于编辑第二层。','在两层网格上按列触发。被读取的第一层向上移一格、第二层向下移一格，并在边缘回绕。',
  [...sequencerFormulas,'r′ = (r ± 1 + 24) mod 24'],['记录普通与第二层的布尔值。','播放列上的音符。','每步移动同列的一部分音符，使旋律逐轮变化。'],e=>stepGrid(e,'mod'),'网页在每次步进最多移动两组格子，近似原版音频回调中的移动频率限制。');

const oscMessages=[];
function oscReceive(message){
  oscMessages.push(message); if(oscMessages.length>16)oscMessages.shift();
}
function oscChannel(env){
  let channel=null;
  try {channel=new BroadcastChannel('avsys2012-osc');channel.onmessage=e=>{const m=e.data;if(m&&typeof m.address==='string'&&Array.isArray(m.args))oscReceive(m);};}
  catch{}
  env.dispose(()=>channel?.close());
  return message=>{oscReceive(message);channel?.postMessage(message);};
}
function bouncingOsc(env){
  const {c,w,h}=env, send=oscChannel(env), p={x:w*.4,y:h*.45};
  let vx=260,vy=205, tone=200, remaining=0,phase=0;
  soundOutput(env,fs=>{phase=(phase+TAU*tone/fs)%TAU;remaining=Math.max(0,remaining-1/fs);return Math.sin(phase)*remaining*1.2;},'试听碰边音');
  return {draw(dt){
    p.x+=vx*dt;p.y+=vy*dt;
    if(p.x<0||p.x>w||p.y<0||p.y>h){
      if(p.x<0||p.x>w){p.x=clamp(p.x,0,w);vx*=-1;}
      if(p.y<0||p.y>h){p.y=clamp(p.y,0,h);vy*=-1;}
      tone=map(p.y,0,h,400,60);remaining=.16;
      send({address:'/playtone',args:[Number(tone.toFixed(2))],types:['float']});
    }
    flat(c,w,h,'#d9d9d9');dot(c,p.x,p.y,20,'#fcfcfc');label(c,'/playtone  '+tone.toFixed(1)+' Hz',25,36);
  }};
}
function oscDebug(env){
  const {c,w,h}=env,send=oscChannel(env);
  env.button('发送整数测试',()=>send({address:'/test/int',args:[42],types:['int32']}));
  env.button('发送文字测试',()=>send({address:'/test/text',args:['hello'],types:['string']}));
  env.button('清除日志',()=>{oscMessages.length=0;});
  return {draw(){
    flat(c,w,h,'#eee');
    label(c,'OSC 地址 / 参数类型 / 值',28,45);
    oscMessages.slice(-14).forEach((m,i)=>label(c,m.address+'    '+m.args.map((v,j)=>(m.types?.[j]||typeof v)+' '+v).join('   '),28,82+i*32));
  }};
}
const oscNote='原版用 UDP。网页在同一案例库通过内存转交消息，普通 HTTP(S) 环境也可通过 BroadcastChannel 在同源标签页传送。';
define('oscExample','碰边发送 OSC 消息','等小球撞边后切换到 OSC 调试查看消息。也可试听碰边音。','撞边时速度对应分量反号。碰撞高度线性映射为频率，写入 /playtone 参数。',
  ['P ← P + v·Δt；碰竖边 vₓ ← −vₓ，碰横边 vᵧ ← −vᵧ','f = 400 − 340·y/H'],['推进速度并检测矩形边界。','把碰边高度写成浮点数消息。'],bouncingOsc,oscNote+'原工程发送端口为 4567。');
define('oscDebug','OSC 消息调试','点击测试按钮或先运行 OSC 碰边案例，再查看本页日志。','OSC 消息按地址和带类型的参数组织，可以打印地址、类型和值来排查通信。',
  ['消息 = 地址 + 类型序列 + 参数序列','支持 int32、float、string 的显示'],['读取浏览器消息队列。','按顺序显示消息地址、类型和值。'],oscDebug,oscNote+'原工程接收端口为 8000。');
