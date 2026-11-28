import {prepare,step,interpolate} from './stretch.mjs';
const $=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let strokes=[],drawing=null,paused=reduced,w=0,h=0,dpr=1,clock=0,previous=0,exampleIndex=0;
const palette=['#ffffff'];
$('guides').checked=false;$('original').checked=false;
document.querySelector('.brand span').textContent='ofZach';
document.querySelector('.edition').textContent='ofZach / algo2012 / week1';
$('hint').textContent='按住鼠标画线，松开后看它慢慢拉直。';
const actions=document.createElement('div');actions.className='view-actions';
const settings=document.createElement('button');settings.textContent='设置';settings.setAttribute('aria-expanded','false');settings.setAttribute('aria-controls','experiment-settings');document.querySelector('aside').id='experiment-settings';
settings.onclick=()=>{const open=document.body.classList.toggle('settings-open');settings.setAttribute('aria-expanded',String(open));};
actions.append(settings);document.body.append(actions);
const notesLink=document.querySelector('.about');notesLink.textContent='算法说明';notesLink.href='#principle';notesLink.setAttribute('aria-expanded','false');
const notesClose=document.createElement('button');notesClose.className='notes-close';notesClose.textContent='关闭 ×';document.querySelector('.principle').prepend(notesClose);
function closeNotes(){document.body.classList.remove('notes-open');notesLink.setAttribute('aria-expanded','false');notesLink.focus();}
notesLink.onclick=event=>{event.preventDefault();const open=document.body.classList.toggle('notes-open');notesLink.setAttribute('aria-expanded',String(open));if(open)notesClose.focus();};notesClose.onclick=closeNotes;
document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(document.body.classList.contains('notes-open'))closeNotes();else{document.body.classList.remove('settings-open');settings.setAttribute('aria-expanded','false');settings.focus();}}});
function announce(message){$('announcement').textContent=message;}
function pause(value){paused=value;$('pause').textContent=paused?'▶ 继续动画':'Ⅱ 暂停动画';}
function line(points,color,width=1.8,dash=[]){if(points.length<2)return;ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.stroke();ctx.setLineDash([]);}
function dot(p,color,r=3){ctx.beginPath();ctx.fillStyle=color;ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();}
function paint(){ctx.clearRect(0,0,w,h);ctx.lineCap='butt';ctx.lineJoin='miter';for(const s of strokes){if($('original').checked)line(s.points,'#88888888',1,[3,5]);line(interpolate(s),s.color,1);}const s=strokes.at(-1);if(s&&$('guides').checked){line([s.a,s.b],'#99999988',1,[6,6]);dot(s.a,'#aaaaaa',2.5);dot(s.b,'#aaaaaa',2.5);dot(s.center,'#cccccc',3);ctx.font='11px monospace';ctx.fillStyle='#cccccc';ctx.fillText('A',s.a.x+7,s.a.y-8);ctx.fillText('B',s.b.x+7,s.b.y-8);ctx.fillText('C',s.center.x+8,s.center.y-9);const current=interpolate(s),stride=Math.max(1,Math.floor(current.length/16));for(let i=0;i<current.length;i+=stride)dot(current[i],s.color,2);}if(drawing)line(drawing,'#ffffff',1);}
function metrics(){const s=strokes.at(-1);$('count').textContent=String(strokes.length).padStart(2,'0')+' 笔画';$('n').textContent=s?s.points.length:'—';$('length').textContent=s?s.length.toFixed(1)+' px':'—';$('angle').textContent=s?(Math.atan2(s.unit.y,s.unit.x)*180/Math.PI).toFixed(1)+'°':'—';$('morph').value=s?s.mix*100:0;$('morphValue').textContent=s?Math.round(s.mix*100)+'%':'0%';$('state').textContent=drawing?'正在绘画':paused?'已暂停':!s?'等待你的笔画':s.toward?'正在舒展':'正在回归';$('geometryNote').textContent=s?.fallback?'起终点重合：使用起点至最远采样点的方向。':'开启辅助线后：C 为采样均值，A—B 为目标线段。';$('hint').style.display=strokes.length||drawing?'none':'block';}
function resize(){const rect=canvas.getBoundingClientRect(),oldW=w,oldH=h;w=rect.width;h=rect.height;dpr=Math.min(devicePixelRatio||1,3);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(oldW&&oldH){const scale=Math.min(w/oldW,h/oldH),transform=p=>({x:(p.x-oldW/2)*scale+w/2,y:(p.y-oldH/2)*scale+h/2});strokes=strokes.map(s=>{const next=prepare(s.points.map(transform));return {...next,mix:s.mix,toward:s.toward,color:s.color};});if(drawing)drawing=drawing.map(transform);}paint();metrics();}
function loadExample(){const pts=[],type=exampleIndex++%3;for(let i=0;i<=180;i++){const t=i/180;if(type===0)pts.push({x:w/2+(t-.5)*Math.min(w*.55,440),y:h/2-Math.sin(t*Math.PI*2)*Math.min(h*.24,110)});else if(type===1){const angle=t*Math.PI*4.5,r=(.12+.88*t)*Math.min(w*.22,h*.34);pts.push({x:w/2+Math.cos(angle)*r,y:h/2+Math.sin(angle)*r});}else pts.push({x:w/2+(t-.5)*Math.min(w*.6,460),y:h/2+Math.sin(t*Math.PI*6)*Math.min(h*.16,75)});}const s=prepare(pts);s.color=palette[0];strokes=[s];metrics();paint();announce('已载入示例，可直接在画布上添加笔画');}
function position(event){const r=canvas.getBoundingClientRect();return {x:event.clientX-r.left,y:event.clientY-r.top};}
let pointerId=null;
canvas.addEventListener('pointerdown',event=>{if(pointerId!==null||event.button!==0)return;pointerId=event.pointerId;canvas.setPointerCapture(pointerId);drawing=[position(event)];event.preventDefault();metrics();});
canvas.addEventListener('pointermove',event=>{if(!drawing||event.pointerId!==pointerId)return;const p=position(event),last=drawing.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)>=1)drawing.push(p);paint();});
canvas.addEventListener('pointerup',event=>{if(!drawing||event.pointerId!==pointerId)return;const p=position(event),last=drawing.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)>=1)drawing.push(p);const s=prepare(drawing);if(s){s.color=palette[strokes.length%palette.length];strokes.push(s);announce('已添加一笔，松手后开始循环变形');}drawing=null;pointerId=null;metrics();paint();});
function cancel(){drawing=null;pointerId=null;metrics();paint();}
canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',()=>{if(drawing)cancel();});
$('pause').onclick=()=>{pause(!paused);metrics();};$('speed').oninput=()=>{$('speedValue').textContent=Number($('speed').value).toFixed(2).replace(/0$/,'')+'×';};
$('morph').oninput=()=>{pause(true);for(const s of strokes){s.mix=Number($('morph').value)/100;s.toward=s.mix>=1?0:1;}metrics();paint();};
for(const id of ['guides','original'])$(id).onchange=paint;
$('example').onclick=loadExample;$('undo').onclick=()=>{strokes.pop();metrics();paint();announce('已撤销一笔');};$('clear').onclick=()=>{strokes=[];drawing=null;pointerId=null;metrics();paint();announce('画布已清空');};
$('save').onclick=()=>{const output=document.createElement('canvas');output.width=canvas.width;output.height=canvas.height;const c=output.getContext('2d');c.fillStyle='#000000';c.fillRect(0,0,output.width,output.height);c.drawImage(canvas,0,0);const a=document.createElement('a');a.download='linear-stretch.png';a.href=output.toDataURL('image/png');a.click();announce('已导出当前画布 PNG');};
document.addEventListener('keydown',event=>{if(event.code==='Space'&&event.target===canvas){event.preventDefault();pause(!paused);metrics();}});
new ResizeObserver(resize).observe(canvas.parentElement);resize();pause(paused);
function frame(now){if(!previous)previous=now;const dt=Math.min(now-previous,100);previous=now;if(!paused){clock+=dt*Number($('speed').value);while(clock>=1000/60){for(const s of strokes)step(s,0.025);clock-=1000/60;}}else clock=0;paint();metrics();requestAnimationFrame(frame);}requestAnimationFrame(frame);
