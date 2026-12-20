(()=>{
 const screen=document.getElementById("crtScreen"),logo=document.getElementById("dvdLogo");
 let x=92,y=230,vx=2.1,vy=1.65,hue=0,last=0,frame=0;
 function animate(now){
  if(!last)last=now;const delta=Math.min(2,(now-last)/16.667);last=now;
  const maxX=Math.max(0,screen.clientWidth-logo.offsetWidth),maxY=Math.max(0,screen.clientHeight-logo.offsetHeight);
  x+=vx*delta;y+=vy*delta;let hit=false;
  if(x<0||x>maxX){x=Math.max(0,Math.min(maxX,x));vx*=-1;hit=true}
  if(y<0||y>maxY){y=Math.max(0,Math.min(maxY,y));vy*=-1;hit=true}
  if(hit){hue=(hue+53)%360;logo.style.filter="hue-rotate("+hue+"deg) saturate(1.25)"}
  logo.style.transform="translate3d("+x+"px,"+y+"px,0)";frame=requestAnimationFrame(animate);
 }
 function start(){x=Math.max(0,Math.min(x,screen.clientWidth-logo.offsetWidth));y=Math.max(0,Math.min(y,screen.clientHeight-logo.offsetHeight));if(!frame)frame=requestAnimationFrame(animate)}
 logo.addEventListener("load",start,{once:true});
 if(logo.complete&&logo.naturalWidth)start();
 addEventListener("resize",()=>{x=Math.max(0,Math.min(x,screen.clientWidth-logo.offsetWidth));y=Math.max(0,Math.min(y,screen.clientHeight-logo.offsetHeight))});
})();
