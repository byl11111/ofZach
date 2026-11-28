export function prepare(points) {
  if (points.length < 2) return null;
  const n = points.length;
  const center = points.reduce((c,p)=>({x:c.x+p.x/n,y:c.y+p.y/n}),{x:0,y:0});
  let length=0;
  for(let i=1;i<n;i++) length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
  if(length<0.001) return null;
  let dx=points[n-1].x-points[0].x,dy=points[n-1].y-points[0].y;
  let d=Math.hypot(dx,dy),fallback=d<0.001;
  // A closed path has no endpoint direction. Use its farthest point from its start.
  if(fallback){ let best=0; for(const p of points){ const dist=Math.hypot(p.x-points[0].x,p.y-points[0].y);if(dist>best){best=dist;dx=p.x-points[0].x;dy=p.y-points[0].y;}} d=best; }
  if(!d) return null;
  const unit={x:dx/d,y:dy/d};
  const a={x:center.x-unit.x*length/2,y:center.y-unit.y*length/2};
  const b={x:center.x+unit.x*length/2,y:center.y+unit.y*length/2};
  // Keep the original i / N convention, including its one-step endpoint shortfall.
  const target=points.map((_,i)=>({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}));
  const distance=points.reduce((sum,p,i)=>sum+Math.hypot(p.x-target[i].x,p.y-target[i].y),0);
  return {points:points.map(p=>({...p})),center,length,unit,a,b,target,distance,fallback,mix:0,toward:1};
}
export function step(stroke,alpha=0.01){
  stroke.mix+=(stroke.toward-stroke.mix)*alpha;
  const error=Math.abs(stroke.toward-stroke.mix)*stroke.distance;
  if(error<2) stroke.toward=1-stroke.toward;
  return error;
}
export function interpolate(stroke){return stroke.points.map((p,i)=>({x:p.x*(1-stroke.mix)+stroke.target[i].x*stroke.mix,y:p.y*(1-stroke.mix)+stroke.target[i].y*stroke.mix}));}
