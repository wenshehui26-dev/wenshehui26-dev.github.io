(function(){
var card=document.getElementById('queen25d');if(!card)return;
var bg=card.querySelector('.q25-bg'),q=card.querySelector('.q25-queen'),cv=card.querySelector('.q25-dust'),ctx=cv.getContext('2d');
var tx=0,ty=0,cx=0,cy=0,sc=0;
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function clamp(v){return Math.max(-1,Math.min(1,v))}
window.addEventListener('pointermove',function(e){var r=card.getBoundingClientRect();tx=clamp((e.clientX-(r.left+r.width/2))/(r.width/2));ty=clamp((e.clientY-(r.top+r.height/2))/(r.height/2))},{passive:true});
function onOrient(e){if(e.gamma==null)return;tx=clamp(e.gamma/28);ty=clamp((e.beta-42)/32)}
if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
  var asked=false;
  var ask=function(){if(asked)return;asked=true;
    DeviceOrientationEvent.requestPermission().then(function(r){if(r==='granted')window.addEventListener('deviceorientation',onOrient,{passive:true})}).catch(function(){})};
  window.addEventListener('pointerdown',ask,{once:true,passive:true});
  window.addEventListener('touchend',ask,{once:true,passive:true});
}else{
  window.addEventListener('deviceorientation',onOrient,{passive:true});
}
window.addEventListener('scroll',function(){sc=clamp(window.scrollY/600)},{passive:true});
var W,H,parts=[];
function resize(){W=cv.width=card.clientWidth*devicePixelRatio;H=cv.height=card.clientHeight*devicePixelRatio;parts=[];for(var i=0;i<46;i++)parts.push({x:Math.random()*W,y:Math.random()*H,r:(Math.random()*1.8+.6)*devicePixelRatio,s:Math.random()*.25+.06,a:Math.random()*.55+.2,ph:Math.random()*6.28})}
resize();addEventListener('resize',resize);
var t0=performance.now(),visible=true;
if('IntersectionObserver' in window){new IntersectionObserver(function(en){visible=en[0].isIntersecting}).observe(card)}
function frame(now){
  requestAnimationFrame(frame);
  if(!visible||document.hidden)return;
  cx+=(tx-cx)*.08;cy+=(ty-cy)*.08;
  if(!reduced){
    bg.style.transform='translate('+(-cx*12)+'px,'+(-cy*9-sc*10)+'px) scale(1.08)';
    q.style.transform='translate('+(cx*22)+'px,'+(cy*14-sc*22)+'px)';
  }
  ctx.clearRect(0,0,W,H);
  var t=(now-t0)/1000;
  for(var i=0;i<parts.length;i++){var p=parts[i];p.y-=p.s*devicePixelRatio;if(p.y<-4){p.y=H+4;p.x=Math.random()*W}
    var tw=.65+.35*Math.sin(t*1.6+p.ph);
    ctx.beginPath();ctx.arc(p.x+cx*36*devicePixelRatio,p.y+cy*22*devicePixelRatio,p.r,0,6.29);
    ctx.fillStyle='rgba(255,214,150,'+(p.a*tw)+')';ctx.fill();}
}
requestAnimationFrame(frame);
})();
