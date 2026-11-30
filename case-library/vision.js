'use strict';

function sineRectangles(env){
  const {c,w,h}=env;
  const rows=[[0,50,64,140,'0,0,255'],[.5,70,32,160,'255,0,0'],[2.5,100,10,190,'255,255,0'],[1.2,100,10,290,'0,255,255'],[1.7,60,22,120,'255,0,255']];
  let freeze=false, phase=0;
  env.toggle('暂停',false,on=>{freeze=on;});
  return {draw(dt){
    if(!freeze)phase+=3*dt;
    flat(c,w,h,'#fff');
    for(const [base,a,rw,rh,color] of rows){
      c.fillStyle='rgba('+color+','+100/255+')';
      for(let i=0;i<Math.floor(w/32);i++)c.fillRect(i*32,h/2-a+a*Math.sin(base+phase+.1*i),rw,rh);
    }
  }};
}
define('sinGraphics','叠色的正弦矩形','观察不同颜色的矩形起伏，可暂停比较相位偏移。','矩形的纵坐标来自正弦函数。五组矩形使用不同振幅、相位偏移和大小。',
  ['yᵢ = H/2 − A + A·sin(θ₀ + θ时 + 0.1i)','θ时每帧 += 0.1，约 30 帧/秒'],['每组遍历每隔 32 像素的水平位置。','算出对应高度，绘制半透明矩形。'],sineRectangles);
function smoothPointer(env){
  const {c,w,h,mouse}=env;
  let p={x:0,y:0};
  return {draw(dt){p=mixPoint(p,mouse,1-.9**(dt*60));flat(c,w,h,'#000');dot(c,p.x,p.y,10,'#fff');}};
}
define('xeno','指数式追随','移动鼠标，观察小圆先快后慢地追上。','每次只消除当前误差的十分之一，所以离目标越近速度越小。',
  ['pₙ₊₁ = 0.9pₙ + 0.1mₙ','m 不变时，pₙ−m = 0.9ⁿ(p₀−m)'],['每帧读目标坐标。','在当前点和目标之间以 0.1 插值。'],smoothPointer);

function pixelEffects(env,kind){
  const {c,w,h,mouse}=env, b=canvasBuffer(w,h), frame=b.createImageData(w,h);
  const data=frame.data, saved=new Uint8ClampedArray(w*h);
  let pause=false, clock=1, fresh=true;
  if(kind==='random')env.toggle('暂停噪声',false,on=>{pause=on;});
  if(kind==='tool')env.button('清空',()=>{saved.fill(0);fresh=true;});
  return {draw(dt){
    clock+=dt;
    if(clock<1/30||kind==='gradient'&&!fresh||pause&&!fresh)return;
    clock%=1/30;fresh=false;
    const mx=mouse.x,my=mouse.y;
    for(let y=0, i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      const j=i*4;
      if(kind==='random'){data[j]=1+Math.random()*254;data[j+1]=1+Math.random()*254;data[j+2]=1+Math.random()*254;}
      else{
        let v=0;
        if(kind==='gradient')v=255*(1-x/w);
        else if(kind==='circle')v=(x-mx)**2+(y-my)**2<10000?255:0;
        else if(kind==='funky')v=127.5+127.5*Math.sin((Math.hypot(x-mx,y-my)+y)/10);
        else{
          const d=Math.sqrt((x-mx)**2+(y-my)**2);
          if(d<100)saved[i]+=30*(1-d/100);
          if(!mouse.down)saved[i]--;
          v=saved[i];
        }
        data[j]=data[j+1]=data[j+2]=v;
      }
      data[j+3]=255;
    }
    b.putImageData(frame,0,0);c.drawImage(b.canvas,0,0);
  }};
}
define('imageBasic','逐像素的 RGB 随机噪声','观察图像刷新或暂停在某一帧。','像素缓冲区按 RGBA 排列，每帧为三个颜色通道抽取独立随机值。',
  ['j = 4(yW + x)','R、G、B ∼ U(1, 255)，A = 255'],['遍历缓冲区的像素。','重写 R/G/B 通道并保持不透明。','一次提交整帧。'],e=>pixelEffects(e,'random'));
define('imageDrawCircle','用距离生成圆形掩膜','移动鼠标，让白色圆随指针移动。','遍历像素，按它与鼠标的欧式距离决定黑白。',
  ['d² = (x−xₘ)² + (y−yₘ)²','I(x,y) = 255 · [d² < 100²]'],['以鼠标为圆心。','逐像素比较平方距离并写入灰度值。'],e=>pixelEffects(e,'circle'));
define('imageDrawingTool','亮度叠加与衰减笔刷','让指针扫过黑色区域，再按住拖动，观察笔迹亮度。','越靠近中心的像素，每帧亮度累加越多。松手时全图亮度逐步衰减。',
  ['I ← min(255, I + 30·max(0,1−d/100))','未按下时 I ← max(0, I−1)'],['对半径内的像素应用衰减核。','鼠标未按下时，额外对缓冲区全体减 1。'],e=>pixelEffects(e,'tool'));
define('imageFunky','径向与纵向叠加波纹','移动鼠标改变连续黑白波的中心。','以到鼠标的距离和所在行共同确定相位。',
  ['d = √((x−xₘ)²+(y−yₘ)²)','I(x,y) = 127.5·[1 + sin((d+y)/10)]'],['计算每个像素的相位。','把 [−1,1] 的正弦输出映射为 [0,255]。'],e=>pixelEffects(e,'funky'));
define('imageGradient','从白到黑的灰度梯度','观察横向亮度随位置均匀变化。','同一列共用亮度。横坐标从 0 走向宽度，亮度线性降低。',
  ['I(x,y) = 255(1 − x/W)','数组索引 i = yW+x'],['逐行遍历。','以横坐标计算灰度并写入缓冲。'],e=>pixelEffects(e,'gradient'));

function countPixels(env){
  const {c,w,h}=env;let index=0;
  const add=d=>{index=(index+d+200)%200;};
  for(const [s,d] of [['←',-1],['→',1],['↑',-20],['↓',20]])env.button(s,()=>add(d));
  return {down(p){const x=Math.floor((p.x-10)/20),y=Math.floor((p.y-10)/20);if(x>=0&&x<20&&y>=0&&y<10)index=y*20+x;},key(k){
    const d={arrowleft:-1,arrowright:1,arrowup:-20,arrowdown:20}[k];if(d)add(d);
  },draw(){
    flat(c,w,h,'#fff');
    const selected={x:index%20,y:Math.floor(index/20)};
    for(let y=0;y<10;y++)for(let x=0;x<20;x++){
      const a=10+x*20,b=10+y*20;
      if(x===selected.x&&y===selected.y){c.fillStyle='#000';c.fillRect(a,b,20,20);}
      c.strokeStyle='#000';c.lineWidth=1;c.strokeRect(a+.5,b+.5,20,20);
    }
    ['position = '+index,'position / width = '+(index/20).toFixed(3),'y = '+selected.y,'x = '+selected.x,'y × width + x = '+index].forEach((s,i)=>label(c,s,25,250+30*i,'#606060',15));
  }};
}
define('imageCounting','像素索引与坐标','点击网格或用方向键移动黑格，观察下面的索引关系。','行优先内存布局把二维位置变成连续的一维编号。',
  ['i = yW + x','x = i mod W，y = ⌊i/W⌋'],['左右每次移动一个索引，上下移动一个整行。','用整数除法和余数求坐标，超出末端后循环。'],countPixels);

function loadPicture(env,name,onReady){
  const file=env.asset(name);
  if(!file){env.status('课件缺少图像 '+name+'。');return;}
  const img=new Image();
  img.onload=()=>{if(!env.isDisposed())onReady(img);};
  img.onerror=()=>env.status('无法读取课件图像 '+name+'。');
  img.src=file;
}
function luma(r,g,b){return Math.round(.299*r+.587*g+.114*b);}
function pictureLab(env,kind){
  const {c,w,h,mouse,entry}=env;
  const draft=entry.chapter==='temp', color=kind==='color', circles=kind==='gray'||color;
  const filename=circles?(color&&!draft?'frog.jpg':'squirrel.png'):kind==='cv'?'test.png':kind==='invert'?'disneyland.jpg':'Red_eyed_tree_frog_edit2.jpg';
  let layer=null, original=null, texture=null, iw=0, ih=0, oldSetting=-1;
  const threshold=kind==='cv'&&draft?env.range('灰度阈值',0,255,1,127):null;
  if(threshold)threshold.field.addEventListener('input',()=>{oldSetting=-1;});
  function prepare(img){
    const fit=Math.min(1,(circles?Math.max(w/2-12,300):w/2)/img.naturalWidth,(color?h-210:h)/img.naturalHeight);
    iw=Math.max(1,Math.floor(img.naturalWidth*fit));ih=Math.max(1,Math.floor(img.naturalHeight*fit));
    original=canvasBuffer(iw,ih);original.drawImage(img,0,0,iw,ih);
    texture=original.getImageData(0,0,iw,ih);layer=canvasBuffer(iw,ih);
    if(kind==='gray'){
      const mono=original.createImageData(iw,ih);
      for(let i=0;i<mono.data.length;i+=4){
        const v=luma(texture.data[i],texture.data[i+1],texture.data[i+2]);mono.data.set([v,v,v,255],i);
      }
      original.putImageData(mono,0,0);texture=mono;
    }
    if(kind==='invert'){
      const p=layer.createImageData(iw,ih);
      for(let i=0;i<p.data.length;i+=4)p.data.set([255-texture.data[i],255-texture.data[i+1],255-texture.data[i+2],255],i);
      layer.putImageData(p,0,0);
    }else if(kind==='sort'){
      const values=Array.from({length:256},()=>[]);
      for(let i=0;i<texture.data.length;i+=4)values[Math.max(texture.data[i],texture.data[i+1],texture.data[i+2])].push(i);
      const sorted=layer.createImageData(iw,ih);let j=0;
      for(let v=255;v>=0;v--)for(const i of values[v]){sorted.data.set(texture.data.subarray(i,i+4),j);j+=4;}
      layer.putImageData(sorted,0,0);
    }
  }
  loadPicture(env,filename,prepare);
  return {move(p){if(threshold)threshold.value=Math.min(255,Math.floor(p.x));},draw(){
    flat(c,w,h,circles?'#000':'#fff');
    if(!original)return;
    if(!color)c.drawImage(original.canvas,0,0);
    if(circles){
      const step=color?Math.max(1,Math.floor(mouse.inside?mouse.x:9)):8;
      for(let y=0;y<ih;y+=step)for(let x=0;x<iw;x+=step){
        const i=4*(y*iw+x), a=texture.data;
        const tint=color?'rgb('+a[i]+' '+a[i+1]+' '+a[i+2]+')':'#fff';
        const r=color?step/2:map(a[i],0,255,1,5);
        dot(c,300+x,y+(color&&!draft?200:0),r,tint);
      }
    }else if(kind==='cv'){
      const setting=threshold?threshold.value:Math.floor(mouse.inside?mouse.x:21);
      if(setting!==oldSetting){
        oldSetting=setting;
        if(threshold){
          const mask=layer.createImageData(iw,ih);
          for(let i=0;i<mask.data.length;i+=4){
            const v=luma(texture.data[i],texture.data[i+1],texture.data[i+2])>setting?255:0;
            mask.data.set([v,v,v,255],i);
          }
          layer.putImageData(mask,0,0);
        }else boxImage(texture,layer,setting);
      }
      c.drawImage(layer.canvas,iw,0);
    }else c.drawImage(layer.canvas,iw,0);
  }};
}
function boxImage(raw, layer, radius) {
  const {width:w,height:h,data}=raw, buffer=layer.createImageData(w,h), stride=w+1;
  for(let channel=0;channel<3;channel++){
    const table=new Uint32Array((w+1)*(h+1));
    for(let y=0;y<h;y++){
      let row=0;
      for(let x=0;x<w;x++){row+=data[(y*w+x)*4+channel];table[(y+1)*stride+x+1]=table[y*stride+x+1]+row;}
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=Math.max(0,x-radius),b=Math.min(w,x+radius+1),c=Math.max(0,y-radius),d=Math.min(h,y+radius+1);
      const sum=table[d*stride+b]-table[d*stride+a]-table[c*stride+b]+table[c*stride+a];
      buffer.data[(y*w+x)*4+channel]=sum/((b-a)*(d-c));
    }
  }
  for(let i=3;i<buffer.data.length;i+=4)buffer.data[i]=255;
  layer.putImageData(buffer,0,0);
}
define('introToOpenCV','局部平均模糊','横向移动鼠标，对照左侧原图与右侧模糊图。','模糊用一个像素邻域的平均值代替中心值，窗口越大，细节越少。',
  ['窗口边长 K = 2⌊x鼠标⌋ + 1','I′(x,y) = Σ邻域 I / 邻域像素数'],['为每个颜色通道求积分图。','按鼠标设置窗口大小，用四个角的累积和求局部均值。'],e=>pictureLab(e,'cv'),'网页直接实现盒式模糊，边缘使用图内有效邻域。');
draftLessons.set('introToOpenCV',{title:'灰度阈值入门',usage:'移动鼠标或调整阈值，比较原图和二值结果。',principle:'temp 源码调用 threshold，而正式版调用 blur。早期版把亮度分为黑和白。',formulas:['Y ≈ 0.299R + 0.587G + 0.114B','I′ = 255 · [Y > T]'],steps:['读取原图并从 RGB 得到亮度。','比较亮度和阈值，写入二值掩膜。'],note:'这是 temp 中的阈值版本。'});
define('loadImage','松鼠图像的亮度点阵','左侧是原图的灰度版，右侧是每八像素采样形成的点阵。','读回图像灰度，用亮度确定小圆半径。',
  ['i = yW+x','r = 1 + 4I[i]/255'],['加载图像并提取灰度。','横纵每隔 8 像素采样，用固定白色画圆。'],e=>pictureLab(e,'gray'));
define('loadImage2','彩色像素的大圆采样','横向移动鼠标，改变彩色点阵的密度与圆半径。','采样点的三个颜色通道直接变成圆的颜色。鼠标决定采样步长。',
  ['RGB 索引 j = 3(yW+x)','步长 s = max(1,⌊x鼠标⌋)，r ≈ s/2'],['读取彩色图。','在二维网格按步长跳采，用该点颜色画圆。'],e=>pictureLab(e,'color'));
draftLessons.set('loadImage2',{title:'松鼠彩色像素采样',note:'temp 版读取 squirrel.png，圆点图从画布顶边开始。正式工程读取 frog.jpg，并向下移动了 200 像素。'});
define('colorSort_detroit','按亮度重排像素','观察左图原图和按全图亮度重排的右图。','把每个 RGB 三元组按最大通道的值从高到低排序，回填图像。颜色保持，位置改变。',
  ['B(R,G,B) = max(R,G,B)','B₀ ≥ B₁ ≥ … ≥ Bₙ₋₁'],['把读到的颜色按亮度放进 256 个桶。','从亮到暗遍历桶并按行写回。'],e=>pictureLab(e,'sort'),'案例名含 detroit，实际源码加载的是 Red_eyed_tree_frog_edit2.jpg。');
define('disneyland_invert','迪士尼图像反相','对照左右的原图与补色结果。','对三个 8 位颜色通道分别做 255 减原值。',
  ['(R′,G′,B′) = (255−R,255−G,255−B)','再次反相还原：255−(255−v) = v'],['读取每个像素的 RGB。','逐通道反转并在右侧显示输出。'],e=>pictureLab(e,'invert'));

function videoInput(env,width,height) {
  const buffer=canvasBuffer(width,height);
  const video=document.createElement('video'); video.muted=true; video.playsInline=true;
  let stream=null, busy=false, disabled=false;
  env.button('启用摄像头',async()=>{
    if(busy||stream)return;busy=true;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('unavailable');
      const input=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:320},height:{ideal:240}},audio:false});
      if(env.isDisposed()){input.getTracks().forEach(t=>t.stop());return;}
      stream=input;video.srcObject=stream;await video.play();disabled=false;env.status('实时摄像头输入。');
    }catch{
      stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
      env.status('摄像头未能开启，继续使用演示帧。');
    }finally{busy=false;}
  });
  env.button('演示输入',()=>{disabled=true;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;env.status('演示模式 · 画布会生成运动图形。');});
  env.dispose(()=>{stream?.getTracks().forEach(t=>t.stop());video.pause();video.srcObject=null;});
  env.status('演示模式 · 也可启用摄像头。');
  return {
    buffer,
    frame(t,mirror=false){
      if(!disabled&&video.readyState>=2){
        buffer.save();
        if(mirror){buffer.translate(width,0);buffer.scale(-1,1);}
        buffer.drawImage(video,0,0,width,height);
        buffer.restore();
      }else{
        const x=width*(.48+.29*Math.sin(t*1.35)), y=height*(.52+.22*Math.cos(t*1.7));
        flat(buffer,width,height,'#282f40');
        for(let i=0;i<width;i+=16){buffer.fillStyle='#414c5b';buffer.fillRect(i,0,1,height);}
        for(let i=0;i<height;i+=16){buffer.fillStyle='#414c5b';buffer.fillRect(0,i,width,1);}
        buffer.fillStyle='#e97557';buffer.fillRect(x-14,y-14,28,28);
        buffer.fillStyle='#f3d17a';buffer.fillRect(x-10,y-10,10,10);
        dot(buffer,width*.66+width*.17*Math.cos(t*1.65),height*.63+height*.15*Math.sin(t*1.95),13,'#a1d8bb');
      }
      return buffer.getImageData(0,0,width,height).data;
    }
  };
}
function grayFrame(raw){
  const a=new Uint8Array(raw.length/4);
  for(let i=0;i<a.length;i++)a[i]=luma(raw[i*4],raw[i*4+1],raw[i*4+2]);
  return a;
}
function grayPanel(target,data){
  const w=target.canvas.width,h=target.canvas.height,p=target.createImageData(w,h);
  for(let i=0;i<data.length;i++){const j=4*i; p.data[j]=p.data[j+1]=p.data[j+2]=data[i];p.data[j+3]=255;}
  target.putImageData(p,0,0);
}
function hsvChannels(r,g,b){
  const v=Math.max(r,g,b), min=Math.min(r,g,b),d=v-min;
  let hue=0;
  if(d)hue=v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d;
  return [Math.round(((hue+6)%6)*255/6),v?Math.round(255*d/v):0,v];
}
function hsvScene(env){
  const {c,w,h}=env, sw=160,sh=120, source=videoInput(env,sw,sh);
  const planes=Array.from({length:4},()=>canvasBuffer(sw,sh));
  const threshold=['色相差','饱和度差','明度差'].map((txt,i)=>env.range(txt,0,127,1,[20,30,25][i]));
  const bands=Array.from({length:4},()=>new Uint8Array(sw*sh));
  let pick=[10,180,232], timer=1;
  return {
    down(p){if(p.x<320&&p.y<240){const i=Math.min(sw*sh-1,Math.floor(p.y/2)*sw+Math.floor(p.x/2));pick=bands.slice(0,3).map(b=>b[i]);}},
    draw(dt,t){
      timer+=dt;if(timer<1/24)return;timer%=1/24;
      const input=source.frame(t);
      for(let i=0;i<sw*sh;i++){
        const j=i*4, hsv=hsvChannels(input[j],input[j+1],input[j+2]);
        for(let b=0;b<3;b++)bands[b][i]=hsv[b];
        const delta=Math.abs(hsv[0]-pick[0]);
        bands[3][i]=Math.min(delta,255-delta)<=threshold[0].value&&Math.abs(hsv[1]-pick[1])<=threshold[1].value&&Math.abs(hsv[2]-pick[2])<=threshold[2].value?255:0;
      }
      flat(c,w,h,'#fff');c.drawImage(source.buffer.canvas,0,0,320,240);
      for(let i=0;i<4;i++){
        const x=i===3?0:i*320,y=i===3?520:260;
        grayPanel(planes[i],bands[i]);c.drawImage(planes[i].canvas,x,y,320,240);
        label(c,['H','S','V','掩膜'][i],x+7,y+23,'#fff');
      }
      label(c,'当前 HSV  '+pick.join(' / '),355,52);
      label(c,'点击左上图像取色',355,81);
    }
  };
}
const cameraNote='可使用实时摄像头。默认用可见的几何动画提供可复查的输入。';
define('opencv_color','HSV 取色与颜色掩膜','点击左上图像中的颜色，调整 H/S/V 容差。','色相在一个环上，需要比较较短的角距离。三个通道都在容差内的像素才保留。',
  ['V = max(R,G,B)，S = (V−min(R,G,B))/V（V>0）','dH = min(|H−H₀|, 255−|H−H₀|)','M = 255 · [dH≤Tᴴ ∧ |S−S₀|≤Tˢ ∧ |V−V₀|≤Tⱽ]'],['从 RGB 求 HSV 三通道。','从点击位置取目标 HSV。','逐像素比较容差并标出符合条件的点。'],hsvScene,cameraNote);

function groupsOfMask(data,w,h){
  const visited=new Uint8Array(data.length),out=[], stack=new Int32Array(data.length);
  for(let i=0;i<data.length;i++){
    if(!data[i]||visited[i])continue;
    let count=0,size=1;
    const bounds=[w,h,0,0],edge=[];
    stack[0]=i;visited[i]=1;
    while(size){
      const k=stack[--size],x=k%w,y=Math.floor(k/w);count++;
      bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
      const neighbors=[x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1];
      if(neighbors.some(j=>j<0||!data[j]))edge.push({x,y});
      for(const j of neighbors){if(j<0||!data[j]||visited[j])continue;visited[j]=1;stack[size++]=j;}
    }
    out.push({count,bounds,edge});
  }
  return out.sort((a,b)=>b.count-a.count);
}
function smoothMask(source,w,h,radius){
  const filtered=new Uint8ClampedArray(source.length), cols=new Float32Array(source.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0,count=0;
    for(let i=Math.max(0,x-radius);i<=Math.min(w-1,x+radius);i++){sum+=source[y*w+i];count++;}
    cols[y*w+x]=sum/count;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0,count=0;
    for(let i=Math.max(0,y-radius);i<=Math.min(h-1,y+radius);i++){sum+=cols[i*w+x];count++;}
    filtered[y*w+x]=sum/count;
  }
  return filtered;
}
function movementScene(env,kind){
  const {c,w,h,entry}=env;
  const sw=160,sh=120,bg=kind.startsWith('presence'),draft=entry.chapter==='temp';
  const source=videoInput(env,sw,sh);
  const threshold=env.range('差分阈值',0,255,1,127);
  const views=Array.from({length:4},()=>canvasBuffer(sw,sh));
  let history=new Uint8ClampedArray(sw*sh);
  const historyLayer=canvasBuffer(sw,sh);
  let old=null, background=null, capture=false, debug=true, timer=1, audio=null;
  const mark=()=>{capture=true;};
  if(bg)env.button('学习背景',mark);
  if(kind==='presence3')env.toggle('显示调试画面',true,on=>{debug=on;});
  const min=kind==='presence2'?env.range('最小像素数',0,5000,25,100):null;
  const max=kind==='presence2'?env.range('最大像素数',100,25000,100,10000):null;
  const limit=kind==='presence2'?env.range('最多区域',0,20,1,3):null;
  if(kind==='motion'){
    const path=env.asset(draft?'1085.mp3':'EndMusic.mp3');
    if(path){
      audio=new Audio(path);audio.loop=true;audio.preservesPitch=false;
      env.toggle('运动驱动声音',false,on=>{if(on)audio.play().catch(()=>env.status('音频无法播放。'));else audio.pause();});
      env.dispose(()=>audio.pause());
    }
  }
  const particles=kind==='presence3'?Array.from({length:draft?1000:100},()=>({x:Math.random()*w,y:Math.random()*h,energy:1})):[];
  return {key(k){if(k===' '&&bg)mark();if(k==='d'&&kind==='presence3')debug=!debug;},draw(dt,t){
    timer+=dt;if(timer<1/24)return;timer%=1/24;
    const input=grayFrame(source.frame(t)), previous=old||input;
    if(!background||capture){background=input.slice();capture=false;}
    const base=bg?background:previous, diff=new Uint8Array(input.length);let count=0;
    for(let i=0;i<input.length;i++){if(Math.abs(input[i]-base[i])>threshold.value){diff[i]=255;count++;}}
    old=input;
    if(audio){
      audio.playbackRate=map(count*4,0,5000,draft?.3:.9,draft?3:1);
      audio.volume=draft?1:map(count*4,0,5000,0,1);
    }
    flat(c,w,h,'#fff');
    if(debug||kind!=='presence3'){
      [input,base,diff].forEach((a,i)=>grayPanel(views[i],a));
      const panels=[[20,20,320,240,'当前帧'],[360,20,320,240,bg?'背景':'上一帧'],[20,280,kind==='motion'?640:320,kind==='motion'?480:240,'变化掩膜']];
      panels.forEach(([x,y,pw,ph,title],i)=>{c.drawImage(views[i].canvas,x,y,pw,ph);label(c,title,x+8,y+24,'#fff');});
      label(c,'变化像素 '+count*4,700,55);
    }
    if(kind==='motionHistory'){
      for(let i=0;i<history.length;i++)history[i]=Math.max(0,history[i]-2)+diff[i];
      history=smoothMask(history,sw,sh,2);
      grayPanel(historyLayer,history);
      c.drawImage(historyLayer.canvas,360,280,320,240);
      label(c,'运动历史',370,305,'#fff');
    }
    if(kind==='presence2'){
      const selected=groupsOfMask(diff,sw,sh).filter(g=>g.count*4>=min.value&&g.count*4<=max.value).slice(0,limit.value);
      for(const g of selected){
        const [x,y,a,b]=g.bounds;
        c.strokeStyle='#ed7465';c.lineWidth=2;c.strokeRect(20+x*2,280+y*2,(a-x+1)*2,(b-y+1)*2);
        for(const p of g.edge){c.fillStyle='#ffbd55';c.fillRect(20+p.x*2,280+p.y*2,2,2);}
      }
      label(c,'保留区域 '+selected.length,700,85);
    }
    for(const p of particles){
      p.energy=.99*p.energy+.05;
      const row=Math.floor(p.y/h*sh), col=Math.floor(p.x/w*sw);
      if(diff[row*sw+col])p.energy=0;
      dot(c,p.x,p.y,30*p.energy,'rgba(255,0,0,.39)');
    }
  }};
}
const diffFormula='Mₜ(x,y) = 255 · [|Iₜ(x,y) − I参考(x,y)| > T]';
define('opencv_motion','帧差检测与音乐速度','让画面运动，调节阈值，开启声音试听变化。','相邻帧中灰度差较大的像素被计为运动。数量控制音频的速度与音量。',
  [diffFormula,'N = Σ[M>0]；倍速 = map(N,0…5000,0.9…1)','音量 = clamp(N/5000,0,1)'],['读取当前灰度帧和上一帧。','绝对差阈值化并计数。','在原素材 EndMusic.mp3 上调整速度和音量。'],e=>movementScene(e,'motion'),cameraNote+'浏览器处理低分辨率帧，计数折算到 320×240。');
draftLessons.set('opencv_motion',{title:'帧差驱动速度 · 早期版',principle:'早期版用运动像素数改变速度，速度范围更宽，未按计数调节音量。',formulas:[diffFormula,'N = Σ[M>0]；倍速 = map(N,0…5000,0.3…3)'],steps:['对相邻帧作阈值差分。','把白色像素数量映射成播放速度。','使用 1085.mp3 播放。'],note:cameraNote+'早期版保留 1085.mp3 及独立的速度范围。'});
define('opencv_motionHistory','运动历史图','观察运动物体走过后的余迹，调整差分阈值。','运动位置写入历史图。旧亮度逐帧衰减，再模糊以得到连贯的残影。',
  [diffFormula,'Hₜ = blur(clamp(max(Hₜ₋₁−2,0) + Mₜ,0,255))'],['先找相邻帧差异。','旧图减 2 加入当下运动像素。','对历史图作盒式模糊，用模糊后的图进入下一帧。'],e=>movementScene(e,'motionHistory'),cameraNote+'网页用半分辨率的 5 像素滤波近似原版 9 像素滤波。');
define('opencv_presence','背景差分检测','点「学习背景」，再移动物体，查看和固定背景的差异。','把参考帧固定后，哪怕物体停止移动，仍可保留它与背景不同的位置。',
  [diffFormula,'I参考 = 捕获的背景帧 B'],['保存一帧为背景。','将实时灰度与背景逐像素相减并设阈。'],e=>movementScene(e,'presence'),cameraNote);
define('opencv_presence2','背景差分与轮廓','学习背景并移动物体，调节保留面积和数量。','白色像素连成区域，按面积筛选。网页标出连通区域外接框及边缘。',
  [diffFormula,'A = 连通区域白色像素数，保留 Aₘᵢₙ ≤ A ≤ Aₘₐₓ 的区域'],['用背景差分取得二值掩膜。','用四邻域搜索白色连通分量。','按面积筛选和排序，标出边缘。'],e=>movementScene(e,'presence2'),cameraNote+'纯 JavaScript 连通分量替代 ofxOpenCV 轮廓查找。');
define('opencv_presence3','背景差分与粒子能量','学习背景、移动物体，观察红色粒子缩小再恢复。','粒子查看自身位置对应的掩膜像素。掩膜为白时能量归零，无活动时逐渐恢复。',
  [diffFormula,'E ← 0.99E + 0.01×5；命中掩膜时 E ← 0','半径 r = 30E'],['得到背景差分掩膜。','从每个粒子对应的像素读取触发状态。','恢复能量并重绘圆形粒子。'],e=>movementScene(e,'presence3'),cameraNote+'正式版 100 个粒子。');
draftLessons.set('opencv_presence3',{title:'背景差分与 1000 个粒子',note:cameraNote+'temp 版保留 1000 个粒子，正式版改为 100 个。'});

function cornerFeatures(pixels,w,h,region){
  const [left,top,right,bottom]=region||[4,4,w-4,h-4], found=[];
  for(let y=Math.max(4,top);y<Math.min(h-4,bottom);y+=2)for(let x=Math.max(4,left);x<Math.min(w-4,right);x+=2){
    let xx=0,xy=0,yy=0;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      const k=(y+j)*w+x+i, dx=pixels[k+1]-pixels[k-1], dy=pixels[k+w]-pixels[k-w];
      xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;
    }
    const value=(xx+yy-Math.hypot(xx-yy,2*xy))/2;
    if(value>20)found.push({x,y,value});
  }
  found.sort((a,b)=>b.value-a.value);
  const max=found[0]?.value||1,selected=[];
  for(const p of found){
    if(p.value<max*.01||selected.length===100)break;
    if(selected.every(q=>(q.x-p.x)**2+(q.y-p.y)**2>=25))selected.push({x:p.x,y:p.y});
  }
  return selected;
}
function sampleGray(src,w,h,x,y){
  x=clamp(x,0,w-1.001);y=clamp(y,0,h-1.001);
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,k=b*w+a;
  return lerp(lerp(src[k],src[k+1],u),lerp(src[k+w],src[k+w+1],u),v);
}
function lucasKanade(a,b,w,h,p,iterations=4){
  const x=Math.round(p.x),y=Math.round(p.y);
  if(x<4||x>w-5||y<4||y>h-5)return null;
  const samples=[];let xx=0,xy=0,yy=0;
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
    const k=(y+j)*w+x+i,gx=(a[k+1]-a[k-1])/2,gy=(a[k+w]-a[k-w])/2;
    xx+=gx*gx;xy+=gx*gy;yy+=gy*gy;samples.push({i,j,k,gx,gy});
  }
  const det=xx*yy-xy*xy;
  if(det<100||((xx+yy)-Math.hypot(xx-yy,2*xy))/2<20)return null;
  let u=0,v=0;
  for(let it=0;it<iterations;it++){
    let xt=0,yt=0;
    for(const q of samples){const diff=a[q.k]-sampleGray(b,w,h,x+q.i+u,y+q.j+v);xt+=q.gx*diff;yt+=q.gy*diff;}
    const du=(yy*xt-xy*yt)/det,dv=(xx*yt-xy*xt)/det;
    u+=du;v+=dv;
    if(Math.abs(u)>12||Math.abs(v)>12)return null;
    if(Math.hypot(du,dv)<.08)break;
  }
  return {x:p.x+u,y:p.y+v};
}
function featureTracking(env,kind){
  const {c,w,h,entry}=env,sw=160,sh=120,source=videoInput(env,sw,sh);
  const render=canvasBuffer(sw,sh);
  let previous=null, track=[], timer=1, needsReseed=true, start=null, end=null, box=null;
  if(kind==='sparse')env.button('重新取点',()=>{box=null;needsReseed=true;});
  const toImage=p=>({x:Math.floor(p.x*sw/w),y:Math.floor(p.y*sh/h)});
  const toStage=p=>({x:p.x*w/sw,y:p.y*h/sh});
  return {
    down(p){if(kind==='sparse'){start=toImage(p);end=start;}},
    drag(p){if(start)end=toImage(p);},
    up(){
      if(!start)return;
      const x=Math.min(start.x,end.x),y=Math.min(start.y,end.y),r=Math.max(start.x,end.x),b=Math.max(start.y,end.y);
      if(r-x>4&&b-y>4){box=[x,y,r,b];needsReseed=true;}
      else track.push(start);
      start=null;end=null;
    },
    key(k){if(k===' '){box=null;needsReseed=true;}},
    draw(dt,t){
      timer+=dt;if(timer<1/24)return;timer%=1/24;
      const input=grayFrame(source.frame(t,kind==='dense'));
      flat(c,w,h,'#646464');
      if(kind!=='dense'||entry.chapter==='temp'){grayPanel(render,input);c.drawImage(render.canvas,0,0,w,h);}
      if(kind==='corners')track=cornerFeatures(input,sw,sh);
      if(kind==='sparse'&&(needsReseed||!track.length)){
        track=cornerFeatures(input,sw,sh,box);needsReseed=false;
      }else if(kind==='sparse'&&previous){
        const next=[];
        for(const p of track){
          const q=lucasKanade(previous,input,sw,sh,p);
          if(!q)continue;
          next.push(q);line(c,toStage(p),toStage(q),'#ff6852',1.8);
        }
        track=next;
      }
      if(kind==='dense'&&previous){
        for(let y=5;y<sh-5;y+=4)for(let x=5;x<sw-5;x+=4){
          const p={x,y},q=lucasKanade(previous,input,sw,sh,p,2);
          if(q&&dist(p,q)>.12)line(c,toStage(p),toStage(mixPoint(p,q,3)),'#fff',1.1);
        }
      }
      for(const p of track){
        const a=toStage(p);
        line(c,{x:a.x-3,y:a.y},{x:a.x+3,y:a.y},kind==='corners'?'#fff':'#6ef286');
        line(c,{x:a.x,y:a.y-3},{x:a.x,y:a.y+3},kind==='corners'?'#fff':'#6ef286');
      }
      if(start){
        const a=toStage(start),b=toStage(end);
        c.strokeStyle='#f2bc4b';c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
      }
      previous=input;
    }
  };
}
const cornerFormulas=['G = Σ窗口 [Iₓ², IₓIᵧ; IₓIᵧ, Iᵧ²]','角点评分 S = λₘᵢₙ(G)'];
const flowFormulas=['Iₓu + Iᵧv + Iₜ ≈ 0','G·[u,v]ᵀ = −Σ窗口 [IₓIₜ, IᵧIₜ]ᵀ'];
define('computerVisionExample_GoodFeaturesToTrack','Shi–Tomasi 角点','用演示帧或摄像头观察十字标记出现在角点和纹理丰富处。','如果局部梯度向量在两种方向都有足够变化，矩阵的较小特征值也大。这样的点更容易跟踪。',
  [...cornerFormulas,'保留 S ≥ 0.01·max(S) 且彼此相距足够的候选点'],['对灰度帧估计水平和垂直梯度。','对局部矩阵求较小特征值。','按分数选点并抑制距离太近的候选。'],e=>featureTracking(e,'corners'),cameraNote+'网页采用纯 JS 的 Shi–Tomasi 核心步骤，帧和窗口经过缩放。');
define('computerVisionExample_opticalFlow_wFeatures','角点的稀疏光流','拖框指定区域，或点击补一个点，观察特征点随画面移动。','亮度近似不变。用每个点附近的一组像素，最小二乘估计下一帧的局部位移。',
  [...cornerFormulas,...flowFormulas],['在灰度图或选择框内找角点。','用局部梯度和帧差构建 2×2 方程。','迭代更新点的位置，忽略退化或离开画面的点。'],e=>featureTracking(e,'sparse'),cameraNote+'浏览器实现单尺度迭代 Lucas–Kanade，原版采用金字塔 LK。');
define('opticalFlow_wLines','以线段显示光流场','让画面移动，观察线段的方向与长度。','在规则采样网格上估计位移，用箭线的方向和长度表示局部运动。',
  [...flowFormulas,'P末 = P起 + 3(u,v)'],['输入镜像灰度帧。','用相邻帧在规则网格中求光流。','把估算位移放大后绘制。'],e=>featureTracking(e,'dense'),cameraNote+'浏览器使用稀疏规则网格近似原 OpenCV 光流场。');
draftLessons.set('opticalFlow_wLines',{title:'叠在灰度视频上的光流',note:cameraNote+'temp 保留灰度视频背景，正式版仅显示光流线。'});

function depthThreshold(env){
  const {c,w,h,mouse}=env;
  const sw=160,sh=120,b=canvasBuffer(sw,sh), output=new Uint8Array(sw*sh);
  const near=env.range('近端 mm',0,2000,10,500),far=env.range('远端 mm',0,2000,10,2000);
  let invert=false,binary=false,imported=null;
  env.toggle('近处为白',true,on=>{invert=!on;});
  env.toggle('深度二值化',false,on=>{binary=on;});
  env.file('灰度深度图','image/*',f=>{
    const img=new Image(),url=URL.createObjectURL(f);
    img.onload=()=>{b.drawImage(img,0,0,sw,sh);imported=grayFrame(b.getImageData(0,0,sw,sh).data);URL.revokeObjectURL(url);env.status('使用导入的灰度深度图。');};
    img.onerror=()=>{URL.revokeObjectURL(url);env.status('无法读取这张图片。');}; img.src=url;
  });
  env.button('使用合成深度',()=>{imported=null;env.status('合成深度图 · 不需要 Kinect。');});
  env.status('合成深度图 · 可导入灰度图。');
  return {draw(dt,t){
    if(near.value===far.value){flat(c,w,h,'#222');label(c,'近端与远端需要取不同值。',24,50,'#fff');return;}
    const cx=sw*(.5+.18*Math.sin(t*.7));
    for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
      const i=y*sw+x;
      const depth=imported?imported[i]/255*2000:clamp(1880-1350*Math.exp(-((x-cx)**2+(y-58)**2)/770)+y*2,0,2000);
      const white=invert?0:255,black=invert?255:0;
      const v=binary?(depth>(near.value+far.value)/2?black:white):map(depth,near.value,far.value,white,black);
      output[i]=depth===0?0:mouse.down?(v>=mouse.x?255:0):v;
    }
    grayPanel(b,output);c.drawImage(b.canvas,0,0,w,h);label(c,'按住并横向拖动可再设灰度阈值',20,29,'#eee',14);
  }};
}
define('kinectThresholdingExample','深度映射与阈值','调节近端、远端或导入一张灰度深度图。按住并横移可加上亮度阈值。','把毫米深度从近远区间线性转换为灰度。也可在指定阈值切成两类。',
  ['u = clamp((d−d近)/(d远−d近), 0, 1)','近处为白时 I = 255(1−u)','二值：I = 255·[d ≤ (d近+d远)/2]（近处为白）'],['读取合成或导入的一帧深度。','映射区间和极性，按需二值化。','拖动时对输出灰度再比较一次。'],depthThreshold,'网页使用合成或导入的深度图替代 Kinect。原版二值分支在初始化前读取阈值变量，网页明确使用近、远值的中点。');
