'use strict';

function singleLine(env, mode) {
  const {c,w,h,mouse} = env;
  let points = [], clock = 0;
  const clear = () => { points = []; };
  env.button('清空', clear);
  env.button('载入示例笔迹', () => { points = strokeExample(w,h); });
  function update() {
    if (mode === 'offset' && mouse.down) {
      points.push({ x: mouse.x, y: mouse.y });
      for (const p of points) { p.x -= .05*(mouse.x-w/2); p.y -= .05*(mouse.y-h/2); }
    }
    if (mode === 'random') for (const p of points) { p.x += 2*Math.random()-1; p.y += 2*Math.random()-1; }
    if (mode === 'push' && !mouse.down && mouse.inside) for (const p of points) {
      const d = dist(p,mouse);
      if (d > 0 && d < 100) {
        const f = 2*(1-d/100)/d;
        p.x += (mouse.x-p.x)*f; p.y += (mouse.y-p.y)*f;
      }
    }
  }
  return {
    down: clear, drag(p) { if (mode !== 'offset') points.push(p); },
    up() { if (mode === 'push') points = uniform(points, points.length*5); },
    draw(dt) {
      clock += dt;
      if (clock >= 1/30) { update(); clock %= 1/30; }
      flat(c,w,h,'#000'); poly(c,points,'#fff');
    }
  };
}
define('intro','基础折线','按住拖动，下一笔会清除上一笔。','每次拖动取一对坐标，依序连接成折线。',
  ['Pᵢ = (xᵢ, yᵢ)', 'P(λ) = Pᵢ + λ(Pᵢ₊₁ − Pᵢ)'], ['落笔清空轨迹。','拖动添加顶点并按顺序画线。'], e => singleLine(e,'intro'));
define('intro_offsetFromCenter','相对中心偏移','按住拖向边缘，观察旧点向相反方向移动。','每一帧把指针到中心的位移向量乘上 0.05，并从所有顶点减去它。',
  ['C = (W/2, H/2)', 'Pᵢ ← Pᵢ − 0.05(M − C)'], ['按下清空旧线。','每帧添加当前点，再平移所有点。'],e=>singleLine(e,'offset'));
define('intro_pushVertices','附近顶点的吸引','画一笔然后松手，把指针靠近线条。','虽然文件名是 pushVertices，源码实际使半径内的顶点向鼠标移动。松手后按弧长加密采样。',
  ['d = ‖M − P‖', 'P ← P + 2(1 − d/100)(M − P)/d，0 < d < 100'], ['将线按弧长重采样为约五倍点数。','对离鼠标不足 100 像素的点按距离衰减移动。'],e=>singleLine(e,'push'));
define('intro_random','顶点随机游走','画一笔后等待，观察轮廓逐步变形。','顶点的两个坐标每帧分别加上均匀随机的微小位移。',
  ['Pᵢ(t+1) = Pᵢ(t) + (εₓ, εᵧ)，ε ∼ U(−1, 1)'], ['按住拖动采样。','以约 30 帧每秒对各点独立加入扰动。'],e=>singleLine(e,'random'));

function spinScene(env, help) {
  const {c,w,h,keys} = env;
  let current = [], strokes = [];
  const clear = () => { current = []; strokes = []; };
  env.button('清空', clear);
  env.button('载入示例笔迹', () => { strokes = [strokeExample(w,h).map(p=>({...p,z:.01}))]; });
  const axis = env.select('旋转轴', [['x','X'],['y','Y'],['z','Z']]);
  let rotating = false;
  env.toggle('持续旋转',false,v=>{rotating=v;});
  function rotate(p, dx, dy, dz) {
    let x = p.x-w/2, y = p.y-h/2, z = p.z;
    [y,z] = [y*Math.cos(dx)-z*Math.sin(dx), y*Math.sin(dx)+z*Math.cos(dx)];
    [x,z] = [x*Math.cos(dy)+z*Math.sin(dy),-x*Math.sin(dy)+z*Math.cos(dy)];
    [x,y] = [x*Math.cos(dz)-y*Math.sin(dz), x*Math.sin(dz)+y*Math.cos(dz)];
    Object.assign(p,{x:x+w/2,y:y+h/2,z});
  }
  return {
    down(){current=[];}, drag(p){current.push({...p,z:help?.01:0});},
    up(){if(current.length>1)strokes.push(current); current=[];},
    key(k){if(k===' ')clear();},
    draw(dt){
      const dx = (+keys.has('a')-keys.has('s')+(rotating&&axis.value==='x'))*dt*Math.PI/3;
      const dy = (+keys.has('z')-keys.has('x')+(rotating&&axis.value==='y'))*dt*Math.PI/3;
      const dz = (+keys.has('q')-keys.has('w')+(rotating&&axis.value==='z'))*dt*Math.PI/3;
      flat(c,w,h,'#fff');
      for(const points of [...strokes,current]){
        if(dx||dy||dz) for(const p of points)rotate(p,dx,dy,dz);
        if(!help){poly(c,points);continue;}
        for(let i=1;i<points.length;i++){
          const a=points[i-1], b=points[i];
          if((a.z<0)===(b.z<0)){line(c,a,b,a.z<0?'#808080':'#000');continue;}
          const at=mixPoint(a,b,-a.z/(b.z-a.z));
          line(c,a,at,a.z<0?'#808080':'#000'); line(c,at,b,b.z<0?'#808080':'#000'); dot(c,at.x,at.y,5,'red');
        }
      }
      label(c,'q、w / a、s / z、x',40,46);
    }
  };
}
const rotationNotes = '网页使用相同的中心与轴向旋转，并将三维点正投影到二维画布。可用工具栏代替键盘。';
define('3d','三维旋转笔迹','画一笔。聚焦画布后按 A/S、Z/X、Q/W，分别绕 X、Y、Z 轴转动。','折线顶点从二维扩展为三维，以画布中心为旋转原点。',
  ['p′ = C + R(p − C)', '绕 X 轴：(y′,z′) = (y cosθ − z sinθ, y sinθ + z cosθ)'],['收集当前笔和历史笔画。','将每个顶点移到中心坐标系，旋转后投影到画布。'],e=>spinScene(e,false),rotationNotes);
define('3dHelp','三维笔迹与平面交点','绘制后用同一组按键旋转，观察灰线和红点。','线段按 z 值着色。两个端点位于平面两侧时，用插值定位穿过 z=0 的位置。',
  ['u = −zₐ / (zᵦ − zₐ)', 'P交 = A + u(B − A)'],['旋转顶点并比较线段两端的 z 符号。','穿过平面时拆成两段，交点标红。'],e=>spinScene(e,true),rotationNotes);

function polarSegments(points) {
  return points.slice(1).map((p,i)=>{
    const heading=angle(points[i],p);
    return { heading, delta:i?wrapAngle(heading-angle(points[i-1],points[i])):0, length:dist(points[i],p) };
  });
}
function angleScene(env, mode){
  const {c,w,h} = env;
  let current=[], paths=[], queue=[], trail=[{x:0,y:0}], follow={x:0,y:0}, heading=0, clock=0;
  const clear=()=>{current=[];paths=[];queue=[];trail=[{x:0,y:0}];follow={x:0,y:0};heading=0;};
  const add=(points,time)=>{
    if(points.length<3)return;
    const segments=polarSegments(points);
    paths.push({points,time,segments});
    if(mode!=='angle'){paths=paths.slice(-8);queue.push(...segments);}
  };
  env.button('清空',clear);
  env.button('载入示例笔迹',()=>add(strokeExample(w,h),env.now));
  function thumbnail(rect,points){
    const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
    const ox=Math.min(...xs), oy=Math.min(...ys), dw=Math.max(...xs)-ox, dh=Math.max(...ys)-oy;
    const s=Math.min(88/(dw || 1),88/(dh || 1));
    poly(c,points.map(p=>({x:rect+(100-dw*s)/2+(p.x-ox)*s,y:(100-dh*s)/2+(p.y-oy)*s})),'#fff');
  }
  return {
    down(p){if(mode==='endless2'&&p.y<100&&paths[Math.floor(p.x/100)]){queue.push(...paths[Math.floor(p.x/100)].segments);return;} current=[];},
    drag(p){current.push(p);},
    up(){add(current,env.now); current=[];},
    key(k){if(mode==='angle'){clear();return;} if(/^\d$/.test(k)&&paths[+k])queue.push(...paths[+k].segments);},
    draw(dt,t){
      flat(c,w,h,'#000');poly(c,current,mode==='angle'?'#fff':'#fff7');
      if(mode==='angle'){
        for(const path of paths){
          const shape=[path.points[0]];
          let a=path.segments[0].heading;
          for(const s of path.segments){a+=s.delta*Math.cos((t-path.time)*.5); const p=shape.at(-1);shape.push({x:p.x+s.length*Math.cos(a),y:p.y+s.length*Math.sin(a)});}
          poly(c,shape,'#fff');
        }
        return;
      }
      clock+=dt;
      if(clock>=1/30){
        clock%=1/30;
        if(queue.length){const s=queue.shift(),p=trail.at(-1); heading+=s.delta;trail.push({x:p.x+Math.cos(heading)*s.length,y:p.y+Math.sin(heading)*s.length});if(trail.length>150)trail.shift();}
        follow=mixPoint(follow,trail.at(-1),.1);
      }
      c.save(); c.translate(w/2-follow.x,h/2-follow.y);
      for(let i=1;i<trail.length;i++)line(c,trail[i-1],trail[i],'rgba(255,255,255,'+(i/(trail.length-1))+')');
      c.restore();
      if(mode==='endless2')paths.forEach((p,i)=>{c.fillStyle='#323232';c.fillRect(i*100,0,99,99);thumbnail(i*100,p.points);label(c,String(i),i*100+5,17,'#fff',12);});
    }
  };
}
define('angleLine','角度与长度重建','画一笔再松手，观察线条周期性展开与反折。','每条边分解为长度和方向。长度保持不变，相邻边的转角乘余弦。',
  ['θᵢ = θᵢ₋₁ + wrap(Δθᵢ) cos(0.5t)', 'Pᵢ₊₁ = Pᵢ + Lᵢ(cosθᵢ, sinθᵢ)'],['提取首边方向和各边的转角、长度。','每帧从起点按新的方向重建。'],e=>angleScene(e,'angle'));
const endlessFormulas=['θ ← θ + Δθᵢ，P ← P + Lᵢ(cosθ,sinθ)','C ← 0.9C + 0.1P末'];
define('endlessLine','连续延伸的轨迹','反复画笔并松手，将转角和长度接到已有轨迹末端。','新笔画保存的是相对转向与边长，因此可以从已有笔迹的末端继续生长。',
  endlessFormulas,['松手时把角度差和边长加入队列。','每帧取一个线段并更新跟随中心。','只显示最近 150 个点并从旧到新渐强。'],e=>angleScene(e,'endless'));
define('endlessLine2','带笔迹库的延伸轨迹','多画几笔，点击上方缩略图或按数字键重用该笔。','沿用相对转向进行连续绘制，并用边界框把近八笔等比缩到图块里。',
  [...endlessFormulas,'s = min(图块宽/笔迹宽, 图块高/笔迹高)'],['每次落笔记录一个轮廓及转角序列。','松手时扩展当前长线，缩略图保留最近八笔。','选取缩略图时把同一序列再次排入队列。'],e=>angleScene(e,'endless2'));

function springDrawing(env){
  const {c,w,h,mouse}=env;
  const bead=()=>({x:100,y:100,vx:0,vy:0});
  const b=bead(), tail=bead(); let points=[], demo=false, time=0;
  env.button('清空',()=>{points=[];demo=false;});
  env.toggle('自动演示',false,v=>{demo=v;});
  function move(p, anchor, stiffness, dt){
    const f=dt*60;
    p.vx+=(stiffness*(anchor.x-p.x)-.12*p.vx)*f;
    p.vy+=(stiffness*(anchor.y-p.y)-.12*p.vy)*f;
    p.x+=p.vx*f; p.y+=p.vy*f;
  }
  return {down(){points=[];},draw(dt,t){
    time+=dt;
    while(time>=1/60){
      time-=1/60;
      const target=demo?{x:w*(.5+.27*Math.sin(t*2)),y:h*(.5+.28*Math.sin(t*2.8))}:mouse;
      move(b,target,.15,1/60);move(tail,b,.05,1/60);
      if(mouse.down||demo){points.push({x:tail.x,y:tail.y});if(points.length>500)points.shift();}
    }
    const bg=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);bg.addColorStop(0,'#0a0a0a');bg.addColorStop(1,'#000');flat(c,w,h,bg);
    for(let i=1;i<points.length;i++)line(c,points[i-1],points[i],'rgba(255,255,255,'+i/points.length+')');
  }};
}
define('drawingSprings','双弹簧画笔','按住拖动或开启自动演示，观察双重滞后与摆动。','指针牵引第一个质点，第一点再牵引第二点。用第二点留下逐渐变淡的轨迹。',
  ['F = k(A − P) − 0.12v', 'v ← v + F，P ← P + v；k₁ = 0.15，k₂ = 0.05'],['依次更新两个质点的受力、速度和位置。','绘制时记录末端，保留最近 500 点并按年龄调节透明度。'],springDrawing);

function brushDrawing(env,kind){
  const {c,w,h}=env;
  let points=[];
  const demo=()=>{points=strokeExample(kind==='widthTime'?w*.69:w,h).map(p=>({...p,z:20+10*Math.sin(p.t*5)}));};
  env.button('载入示例笔迹',demo);env.button('清空',()=>{points=[];});
  const text=env.entry.code['src/testApp.cpp']?.match(/string temp = "([^"]+)"/)?.[1] || 'Every point becomes part of a moving line. ';
  function offsets(stroke,mode,color){
    let width=10,direction=0;
    const sides=stroke.map((p,i)=>{
      const a=stroke[Math.max(0,i-1)], b=stroke[Math.min(stroke.length-1,i+1)], theta=angle(a,b);
      direction=i && mode==='ribbon'?direction+.1*wrapAngle(theta-direction):theta;
      if(mode==='fixed')width=10;
      else if(mode==='widthTime')width=p.z;
      else width=.9*width+.1*map(dist(a,b),0,20,mode==='ribbon'?1:40,mode==='ribbon'?80:2);
      const dx=-Math.sin(direction)*width,dy=Math.cos(direction)*width;
      return [{x:p.x-dx,y:p.y-dy},{x:p.x+dx,y:p.y+dy}];
    });
    if(mode==='ribbon'){
      for(let k=0;k<50;k++){
        const a=.67*Math.abs(Math.sin(k*1.24)*Math.cos(k*.32))*(1-Math.abs((k-25)/25)**3);
        poly(c,sides.map(pair=>mixPoint(pair[0],pair[1],k/50)),'rgba(0,0,0,'+a+')');
      }
    }else{
      for(let i=1;i<sides.length;i++){
        const [a,b]=sides[i-1], [d,e]=sides[i];
        polygon(c,[a,b,d],color);polygon(c,[b,e,d],color);
        if(mode==='width'){line(c,a,b,'#666');line(c,b,d,'#666');}
      }
    }
  }
  return {down(){points=[];},drag(p){points.push({...p,z:20+10*Math.sin(p.t*5)});},draw(){
    flat(c,w,h,'#fff');
    if(kind==='type'){
      let width=1,prev=null,gap=20,idx=0;
      for(let i=0;i<points.length;i++){
        const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
        width=.9*width+.1*map(dist(a,b),0,20,1.1,.3);
        if(prev&&dist(prev,p)<=gap)continue;
        c.save();c.translate(p.x,p.y);c.rotate(angle(a,b));c.scale(width,width);
        c.font='64px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#000';
        const s=text[idx++%text.length];c.fillText(s,0,0);gap=c.measureText(s).width*width*.7;prev=p;c.restore();
      }
    }else if(kind==='widthTime'){
      offsets(points,'fixed','#000');offsets(points.map(p=>({...p,x:p.x+300})),'widthTime','#646464');
    }else offsets(points,kind,'#000');
  }};
}
const normals='N = (−sinθ, cosθ)，边界点 = P ± wN';
define('thickness','速度与笔画宽度','慢画和快画一段，比较三角网格的宽度。','相邻采样点间距越大，目标宽度越小。通过指数平滑减少突变。',
  ['w ← 0.9w + 0.1 map(d, 0…20, 40…2)',normals],['用前后两个点估计切向及间距。','构造左右边界，连成三角带并显示网格。'],e=>brushDrawing(e,'width'));
define('thicknessFunction','固定宽度与函数宽度','在左半画布拖动，对照右侧随时间振荡的副本。','给每个点保存绘制时刻的正弦宽度，再用相同的法向生成两条笔画。',
  ['w固定 = 10，w(t) = 20 + 10 sin(5t)',normals],['左侧按固定半宽绘制。','右移 300 像素，使用采样时写入的宽度。'],e=>brushDrawing(e,'widthTime'));
define('ribbon','丝带线束','用不同速度画弯线，观察丝带扭转和散开。','在法向两侧生成 50 条平行轨迹。角度和宽度分别平滑，线束越靠边越透明。',
  ['θ ← θ + 0.1 wrap(θ目标 − θ)', 'w ← 0.9w + 0.1 map(d, 0…20, 1…80)',normals],['平滑方向与半宽。','在左右边界之间等分 50 条轨迹。','按离中心的距离与变化系数决定透明度。'],e=>brushDrawing(e,'ribbon'),'网页以固定连续函数近似原版的 signed noise 透明度。');
define('drawingWithType','沿路径排列文字','拖动画笔形成曲线，文字会沿切线方向排列。','切线方向决定每个字符的旋转，采样间距决定大小，字宽决定下一次落字距离。',
  ['θ = atan2(yᵢ₊₁ − yᵢ₋₁, xᵢ₊₁ − xᵢ₋₁)', 's ← 0.9s + 0.1 map(d, 0…20, 1.1…0.3)'],['估计切线与字符缩放。','超过当前字宽阈值才放下一个字符。'],e=>brushDrawing(e,'type'),'课件目录未附指定字体，网页用系统字体排原程序的文字。');

function mixDrawing(env){
  const {c,w,h}=env;let a=[], b=[], first=true, drawing=false;
  const mix=env.range('插值比例',0,1,.01,.5);
  env.button('载入两笔示例',()=>{a=uniform(strokeExample(w,h,-.12),250);b=uniform(strokeExample(w,h,.13).map(p=>({x:p.x,y:h+60-p.y})),250);});
  env.button('清空',()=>{a=[];b=[];first=true;});
  return {
    down(p){if(p.y<100)return;drawing=true;if(first)a=[p];else b=[p];},
    drag(p){if(drawing&&p.y>=100)(first?a:b).push(p);},
    up(){if(!drawing)return; a=uniform(a,250);b=uniform(b,250);first=!first;drawing=false;},
    draw(){flat(c,w,h,'#000');poly(c,a,'#fff7');poly(c,b,'#fff7');if(!drawing&&a.length===250&&b.length===250)poly(c,a.map((p,i)=>mixPoint(p,b[i],mix.value)),'#fff',2);label(c,first?'绘制第一笔':'绘制第二笔',24,42,'#fff');}
  };
}
define('mixDrawings','两笔之间的插值','在画布上先后画两笔，再拖动比例滑块。','先按累计弧长对两笔进行等距重采样，然后让同编号的点线性混合。',
  ['sᵢ = Σ ‖Pⱼ − Pⱼ₋₁‖', 'Mᵢ = (1 − u)Aᵢ + uBᵢ'],['把每条笔迹重采为 250 个点。','对应编号的坐标按滑块比例混合。'],mixDrawing);

function webDrawing(env) {
  const {c,w,h}=env;
  let points=[], pair=[];
  const clear=()=>{points=[];pair=[];};
  function add(p){for(const q of points)if(dist(p,q)<30)pair.push([p,q]);points.push(p);}
  env.button('清空',clear);env.button('载入示例笔迹',()=>{clear();for(const p of strokeExample(w,h,0,180))add(p);});
  return {drag:add,draw(){flat(c,w,h,'#fff');for(const [a,b] of pair)line(c,a,b,'rgba(30,30,30,.118)');}};
}
define('web','点的邻域连线','慢慢画线，再靠近已有的笔迹画一笔。','每个新顶点连接所有半径 30 内的旧点。半透明边不断叠加，形成网状笔触。',
  ['d(P,Q) = √((xₚ−xᵩ)²+(yₚ−yᵩ)²)', '只在 d < 30 时连边，α = 30/255'],['查找新点范围内的已记录顶点。','为每个匹配画一条低透明度线段。'],webDrawing);

function rotoDrawing(env,videoMode){
  const {c,w,h}=env;
  let strokes=[], current=[], video=null, movieURL='', speed=1, time=0;
  const clear=()=>{strokes=[];current=[];};
  env.button('清空',clear);
  env.button('载入示例笔迹',()=>{strokes=[strokeExample(w,h).map(p=>({...p,t:p.t*1.6}))];});
  if(videoMode){
    env.file('视频','video/*',file=>{
      if(movieURL)URL.revokeObjectURL(movieURL);
      video=document.createElement('video');movieURL=URL.createObjectURL(file);
      video.src=movieURL;video.muted=true;video.loop=true;video.play().catch(()=>env.status('视频无法解码，请尝试 MP4 或 WebM。'));
    });
    env.dispose(()=>{video?.pause();if(movieURL)URL.revokeObjectURL(movieURL);});
  }
  const duration=()=>video&&Number.isFinite(video.duration)&&video.duration>0?video.duration:5;
  return {down(){if(current.length)strokes.push(current);current=[];},drag(p){
    if(videoMode&&p.y>600){speed=map(p.x,0,w,-2,2); if(video&&speed>0){video.playbackRate=clamp(speed,.25,2);video.play().catch(()=>{});}else video?.pause();return;}
    current.push({...p,t:video?.currentTime??time});
  },key:clear,draw(dt){
    time=(time+(videoMode?speed:1)*dt+duration())%duration();
    if(video&&speed<0&&video.readyState>=2&&!video.seeking)video.currentTime=(video.currentTime+dt*speed+duration())%duration();
    const now=video?.currentTime??time;
    flat(c,w,h,'#fff');
    if(video?.readyState>=2)c.drawImage(video,0,0,w,w*video.videoHeight/video.videoWidth);
    else if(videoMode){
      flat(c,w,h,'#e3e4e1');
      dot(c,w*(.5+.24*Math.sin(now*TAU/5)),h*.38,95,'#a1aba9');
      label(c,'演示背景 · 可导入本地视频',24,84);
    }
    label(c,now.toFixed(2)+' s',28,40);
    for(const s of [...strokes,current])for(let i=1;i<s.length;i++){
      const cycle=duration(), age=(now-s[i].t+cycle)%cycle;
      const previousAge=(now-s[i-1].t+cycle)%cycle;
      if(age<=1 && (videoMode || previousAge<=1))line(c,s[i-1],s[i],videoMode?'#f00':'#000',videoMode?1:9);
    }
  }};
}
define('rotoSketch','五秒循环描线','连续画几笔并等待下一轮，观察笔迹按时间显隐。','每个顶点附带 5 秒循环内的时间，显示窗口内的点组成可见线段。',
  ['t循环 = t mod 5', 'ageᵢ = (t循环 − tᵢ + 5) mod 5'],['拖动时保存位置与周期相位。','描出最近 1 秒内的相邻顶点，并在周期边缘回绕。'],e=>rotoDrawing(e,false),'原版时间窗口分支含未初始化索引，网页保留循环窗口意图并修正索引。');
define('rotoSketch2','视频时间描线','导入本地视频或使用演示背景。画布底部拖动可改变前进或后退速度。','同样保存笔迹顶点的时间，这次使用视频播放位置作为时钟。',
  ['tᵢ = 视频播放比例 × 视频时长', 'v = map(x, 0…W, −2…2)'],['读视频当前时刻并写入拖动坐标。','播放、倒放或循环时按视频时间重绘临近笔迹。'],e=>rotoDrawing(e,true),'课件未附 pina.mov。网页可加载本地视频，并用移动几何图形提供可操作的替代背景。');

function timedDrawing(env,multi){
  const {c,w,h,mouse}=env;
  let current=[], strokes=[], enabled=false, live=null;
  const src=lessonCatalog[0].assets['drawbar_c4_a.wav'];
  function voice(){
    const audio=new Audio(src);audio.loop=true;audio.volume=0;audio.preservesPitch=false;
    audio.play().catch(()=>{});return audio;
  }
  const pause=()=>{live?.pause();live=null;for(const s of strokes){s.audio?.pause();s.audio=null;}};
  env.dispose(pause);
  env.toggle('声音',false,on=>{enabled=on;if(on){live=voice();for(const s of strokes)s.audio=voice();}else pause();});
  const clear=()=>{pause();strokes=[];current=[];};
  env.button('清空',clear);
  const add=()=>{
    if(current.length<2)return;
    if(!multi){for(const s of strokes)s.audio?.pause();strokes=[];}
    strokes.push({points:current,start:env.now,audio:enabled?voice():null});current=[];
  };
  env.button('载入示例笔迹',()=>{current=strokeExample(w,h).map(p=>({...p,t:env.now+p.t}));add();});
  const adjust=(audio,p,velocity,scale,mult=1)=>{
    if(!audio)return;
    audio.volume=clamp(lerp(audio.volume,clamp(velocity/scale)*mult,.1));
    audio.playbackRate=lerp(audio.playbackRate,map(p.y,0,h,2.5,.1),.9);
  };
  function positionAt(points,t) {
    let low=0, high=points.length-1;
    while(high-low>1){
      const middle=(high+low)>>1;
      if(points[middle].t>t)high=middle;else low=middle;
    }
    const a=points[low],b=points[high];
    return mixPoint(a,b,clamp((t-a.t)/(b.t-a.t||1)));
  }
  let prev={x:mouse.x,y:mouse.y};
  return {down(p){if(!multi){for(const s of strokes)s.audio?.pause();strokes=[];} current=[p];if(enabled&&!live)live=voice();},drag(p){current.push(p);},up:add,key(k){if(multi&&k===' ')clear();},draw(){
    flat(c,w,h,'#fff');
    for(const s of strokes){
      const p=s.points, duration=p.at(-1).t-p[0].t;
      const time=p[0].t+(env.now-s.start)%Math.max(duration,.01);
      const here=positionAt(p,time),before=positionAt(p,Math.max(time-.09,p[0].t));
      const speed=dist(before,here);
      poly(c,p);dot(c,here.x,here.y,2+speed/5,'#d00000');adjust(s.audio,here,speed,multi?70:40,mouse.down&&multi?.05:1);
    }
    poly(c,current);
    adjust(live,mouse,mouse.down?dist(mouse,prev):0,40);
    prev={x:mouse.x,y:mouse.y};
  }};
}
const timeFormulas=['u = (t − tᵢ)/(tᵢ₊₁ − tᵢ)，P(t) = (1−u)Pᵢ + uPᵢ₊₁','ΔP = P(t) − P(max(0,t−0.09))','播放倍率 = map(y, 0…H, 2.5…0.1)'];
define('time','单笔轨迹的时间与声音','开启声音，画一笔后松手；红点循环走过刚才的轨迹。','记录点的时间，使回放保留原先的快慢。位置的纵坐标和最近 0.09 秒位移用来控制原音。',
  [...timeFormulas,'音量目标 ≈ clamp(‖ΔP‖/40, 0, 1)'],['写入坐标和时间。','按周期定位两点，用时间插值。','用高度控制音调，位移控制音量并改变红点大小。'],e=>timedDrawing(e,false),'音频取自另外一套同批课件中同名的 drawbar_c4_a.aif，转为等样本 WAV。');
define('time2','多笔轨迹的叠加声音','开启声音后画多笔，每一笔独立回放。','每笔记录自己的起始时刻和音频实例，多个循环可以同时进行。',
  [...timeFormulas,'音量目标 ≈ clamp(‖ΔP‖/70, 0, 1)'],['每笔结束时启动独立循环。','用各自的时间轴取回放位置和位移。','正在绘制新笔时压低旧笔的声音。'],e=>timedDrawing(e,true),'音频取自另外一套同批课件中同名的 drawbar_c4_a.aif，转为等样本 WAV。');
