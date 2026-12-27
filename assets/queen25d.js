(function(){
var card=document.getElementById('queen25d');if(!card)return;
var bg=card.querySelector('.q25-bg'),q=card.querySelector('.q25-queen'),cv=card.querySelector('.q25-dust'),ctx=cv.getContext('2d');
var tx=0,ty=0,cx=0,cy=0;
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function clamp(v){return Math.max(-1,Math.min(1,v))}
card.addEventListener('pointermove',function(e){var r=card.getBoundingClientRect();tx=clamp((e.clientX-r.left)/r.width*2-1);ty=clamp((e.clientY-r.top)/r.height*2-1)});
function onOrient(e){if(e.gamma==null)return;tx=clamp(e.gamma/30);ty=clamp((e.beta-45)/30)}
var asked=false;
card.addEventListener('click',function(){if(asked)return;asked=true;
  if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
    DeviceOrientationEvent.requestPermission().then(function(r){if(r==='granted')window.addEventListener('deviceorientation',onOrient,{passive:true})}).catch(function(){});
  }else{window.addEventListener('deviceorientation',onOrient,{passive:true})}
});
window.addEventListener('scroll',function(){var r=card.getBoundingClientRect();var p=(r.top+r.height/2)/innerHeight;ty=clamp((p-.5)*.6)},{passive:true});
var W,H,parts=[];
function resize(){W=cv.width=(card.clientWidth+120)*devicePixelRatio;H=cv.height=(card.clientHeight+120)*devicePixelRatio;parts=[];
  for(var i=0;i<70;i++)parts.push({x:Math.random()*W,y:Math.random()*H,r:(Math.random()*2.2+.8)*devicePixelRatio,s:Math.random()*.3+.08,a:Math.random()*.6+.25,ph:Math.random()*6.28})}
resize();addEventListener('resize',resize);
var t0=performance.now(),visible=true;
new IntersectionObserver(function(en){visible=en[0].isIntersecting}).observe(card);
function frame(now){
  requestAnimationFrame(frame);
  if(!visible||document.hidden||reduced)return;
  cx+=(tx-cx)*.08;cy+=(ty-cy)*.08;
  bg.style.transform='translate3d('+(cx*18)+'px,'+(cy*12)+'px,0)';
  q.style.transform='translate3d('+(cx*34)+'px,'+(cy*20)+'px,0)';
  cv.style.transform='translate3d('+(cx*52)+'px,'+(cy*30)+'px,0)';
  ctx.clearRect(0,0,W,H);
  var t=(now-t0)/1000;
  for(var i=0;i<parts.length;i++){var p=parts[i];p.y-=p.s*devicePixelRatio;if(p.y<-4){p.y=H+4;p.x=Math.random()*W}
    ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.29);
    ctx.fillStyle='rgba(255,214,150,'+(p.a*(.65+.35*Math.sin(t*1.6+p.ph)))+')';ctx.fill();}
}
requestAnimationFrame(frame);
})();
