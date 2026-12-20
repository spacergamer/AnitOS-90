(()=>{
 const screen=document.getElementById("crtScreen"),logo=document.getElementById("dvdLogo");
 let x=92,y=230,vx=2.1,vy=1.65,hue=0,last=0,frame=0;
 const safe=()=>({x:Math.max(30,screen.clientWidth*.065),y:Math.max(34,screen.clientHeight*.09)});
 function animate(now){
  if(!last)last=now;const delta=Math.min(2,(now-last)/16.667);last=now;
  const pad=safe(),maxX=Math.max(pad.x,screen.clientWidth-logo.offsetWidth-pad.x),maxY=Math.max(pad.y,screen.clientHeight-logo.offsetHeight-pad.y);
  x+=vx*delta;y+=vy*delta;let hit=false;
  if(x<pad.x||x>maxX){x=Math.max(pad.x,Math.min(maxX,x));vx*=-1;hit=true}
  if(y<pad.y||y>maxY){y=Math.max(pad.y,Math.min(maxY,y));vy*=-1;hit=true}
  if(hit){hue=(hue+53)%360;logo.style.filter="hue-rotate("+hue+"deg) saturate(1.25)"}
  logo.style.transform="translate3d("+x+"px,"+y+"px,0)";frame=requestAnimationFrame(animate);
 }
 logo.addEventListener("load",()=>{const pad=safe();x=pad.x+24;y=Math.max(pad.y+80,screen.clientHeight*.38);if(!frame)frame=requestAnimationFrame(animate)},{once:true});
 if(logo.complete&&logo.naturalWidth&&!frame)frame=requestAnimationFrame(animate);
 addEventListener("resize",()=>{const pad=safe();x=Math.max(pad.x,Math.min(x,screen.clientWidth-logo.offsetWidth-pad.x));y=Math.max(pad.y,Math.min(y,screen.clientHeight-logo.offsetHeight-pad.y))});
})();
