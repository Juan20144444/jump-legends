
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);
const menu = $("menu");
const gameOver = $("gameOver");
const scoreEl = $("score");
const coinsEl = $("coins");
const comboEl = $("combo");
const bestEl = $("best");
const bankEl = $("bank");
const skinNameEl = $("skinName");
const finalScoreEl = $("finalScore");
const finalCoinsEl = $("finalCoins");
const overTitle = $("overTitle");

let W,H,groundY,tile;
function resize(){
  W = canvas.width = innerWidth;
  H = canvas.height = innerHeight;
  tile = Math.max(42, Math.min(76, W/8.5));
  groundY = H - Math.max(88, H*0.14);
}
addEventListener("resize", resize);
resize();

const SKINS = [
  {name:"Normal", body:"#f07b20", body2:"#d85d13", accent:"#ffffff"},
  {name:"Ninja", body:"#20252e", body2:"#0b0d12", accent:"#ffdf4d"},
  {name:"Robot", body:"#8f9bad", body2:"#5f6b7a", accent:"#00e7ff"},
  {name:"Fuego", body:"#ff432e", body2:"#b91615", accent:"#ffd15a"}
];

let skinIndex = Number(localStorage.getItem("jl_skin") || 0);
let best = Number(localStorage.getItem("jl_best") || 0);
let bank = Number(localStorage.getItem("jl_bank") || 0);

let running=false, last=0, cameraX=0, shake=0, slow=1;
let score=0, coins=0, combo=1, comboTimer=0, revived=false;
let moveLeft=false, moveRight=false;

const player = {
  x: 110, y: 0, w: 44, h: 62, vx: 0, vy: 0,
  speed: 255, jump: -720, gravity: 1900,
  grounded: false, dead:false, runTime:0, face:1
};

let platforms=[], coinItems=[], enemies=[], particles=[], clouds=[], signs=[];
let levelWidth = 5200;

function refreshMenu(){
  bestEl.textContent = best;
  bankEl.textContent = bank;
  skinNameEl.textContent = SKINS[skinIndex].name;
}
refreshMenu();

function rnd(a,b){ return a + Math.random()*(b-a); }
function rects(a,b){ return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }

function makeLevel(){
  platforms=[]; coinItems=[]; enemies=[]; signs=[]; particles=[];
  levelWidth = 5200;

  platforms.push({x:0,y:groundY,w:levelWidth,h:160,type:"ground"});

  const layout = [
    [360,groundY-90,190],[640,groundY-165,180],[920,groundY-118,210],
    [1240,groundY-225,165],[1530,groundY-145,210],[1850,groundY-260,170],
    [2150,groundY-165,200],[2450,groundY-105,240],[2780,groundY-212,175],
    [3100,groundY-148,210],[3420,groundY-245,170],[3730,groundY-130,230],
    [4050,groundY-215,180],[4360,groundY-155,220],[4700,groundY-240,260]
  ];

  layout.forEach((p,i)=>{
    platforms.push({x:p[0],y:p[1],w:p[2],h:28,type:"grass"});
    coinItems.push({x:p[0]+p[2]*0.30,y:p[1]-46,taken:false,spin:Math.random()*6});
    coinItems.push({x:p[0]+p[2]*0.62,y:p[1]-46,taken:false,spin:Math.random()*6});
    if(i%2===1 || i%5===0){
      enemies.push({x:p[0]+p[2]-54,y:p[1]-38,w:38,h:38,min:p[0]+18,max:p[0]+p[2]-48,dir:-1,speed:rnd(55,95),t:Math.random()*10});
    }
    if(i%4===0) signs.push({x:p[0]+20,y:p[1]-52,text:i===0?"SALTA":"OJO"});
  });

  clouds = Array.from({length:9},(_,i)=>({x:i*W/2+rnd(-80,80), y:rnd(45,H*.33), s:rnd(35,80), sp:rnd(6,18)}));
}

function reset(){
  score=0; coins=0; combo=1; comboTimer=0; cameraX=0; shake=0; slow=1; revived=false;
  player.x=110; player.y=groundY-player.h; player.vx=0; player.vy=0; player.grounded=false; player.dead=false; player.runTime=0;
  makeLevel();
  updateHud();
}

function updateHud(){
  scoreEl.textContent = score;
  coinsEl.textContent = coins;
  comboEl.textContent = "x" + combo;
}

function start(){
  reset();
  menu.classList.add("hidden");
  gameOver.classList.add("hidden");
  running=true;
  last=performance.now();
  requestAnimationFrame(loop);
}

function finishLevel(){
  bank += coins + 25;
  best = Math.max(best, score + 250);
  localStorage.setItem("jl_bank", bank);
  localStorage.setItem("jl_best", best);
  refreshMenu();
  overTitle.textContent = "NIVEL COMPLETADO";
  finalScoreEl.textContent = score + 250;
  finalCoinsEl.textContent = coins + 25;
  running=false;
  gameOver.classList.remove("hidden");
}

function end(){
  if(!running) return;
  shake=16;
  createBurst(player.x+player.w/2, player.y+player.h/2, "#ff4040", 22);
  bank += coins;
  best = Math.max(best, score);
  localStorage.setItem("jl_bank", bank);
  localStorage.setItem("jl_best", best);
  refreshMenu();
  overTitle.textContent = "GAME OVER";
  finalScoreEl.textContent = score;
  finalCoinsEl.textContent = coins;
  running=false;
  gameOver.classList.remove("hidden");
}

function revive(){
  if(revived) return;
  revived=true;
  gameOver.classList.add("hidden");
  running=true;
  player.dead=false;
  player.x = Math.max(80, player.x - 180);
  player.y = groundY - player.h - 30;
  player.vy = -300;
  shake = 0;
  last = performance.now();
  createText(player.x, player.y-40, "REVIVIDO", "#42ff89");
  requestAnimationFrame(loop);
}

function jump(){
  if(!running) return;
  if(player.grounded){
    player.vy = player.jump;
    player.grounded=false;
    createBurst(player.x+player.w/2, player.y+player.h, "#fff2a8", 8);
  }
}

function createBurst(x,y,color,count=10){
  for(let i=0;i<count;i++){
    particles.push({x,y,vx:rnd(-160,160),vy:rnd(-260,40),life:rnd(.35,.75),max:.75,color,size:rnd(3,8),text:null});
  }
}

function createText(x,y,text,color){
  particles.push({x,y,vx:0,vy:-80,life:1,max:1,color,size:24,text});
}

function update(dt){
  dt *= slow;
  player.runTime += dt;

  let desired = player.speed;
  if(moveLeft) desired = -player.speed*.55;
  if(moveRight) desired = player.speed*1.35;
  player.vx += (desired - player.vx) * Math.min(1, dt*7);
  player.face = player.vx >= 0 ? 1 : -1;

  player.x += player.vx * dt;
  player.vy += player.gravity * dt;
  player.y += player.vy * dt;

  player.grounded=false;

  for(const p of platforms){
    const prevBottom = player.y + player.h - player.vy*dt;
    const nowBottom = player.y + player.h;
    if(player.x < p.x+p.w && player.x+player.w > p.x && prevBottom <= p.y+8 && nowBottom >= p.y && player.vy >= 0){
      player.y = p.y-player.h;
      player.vy = 0;
      player.grounded = true;
    }
  }

  if(player.grounded && Math.abs(player.vx)>80 && Math.random()<0.28){
    particles.push({x:player.x+rnd(5,player.w-5), y:player.y+player.h, vx:rnd(-45,25), vy:rnd(-35,-8), life:.35, max:.35, color:"rgba(255,255,255,.65)", size:rnd(2,5), text:null});
  }

  if(player.y > H + 180) return end();

  comboTimer -= dt;
  if(comboTimer <= 0){ combo = 1; }

  for(const c of coinItems){
    c.spin += dt*8;
    if(!c.taken && rects({x:player.x+6,y:player.y+6,w:player.w-12,h:player.h-12},{x:c.x,y:c.y,w:30,h:30})){
      c.taken=true;
      coins += combo;
      score += 15*combo;
      combo = Math.min(8, combo+1);
      comboTimer = 1.5;
      createBurst(c.x+15,c.y+15,"#ffd84a",10);
      createText(c.x,c.y-8,"+"+combo,"#fff05a");
    }
  }

  for(const e of enemies){
    e.t += dt;
    e.x += e.dir * e.speed * dt;
    if(e.x < e.min || e.x > e.max) e.dir *= -1;

    const enemyBox={x:e.x,y:e.y,w:e.w,h:e.h};
    const playerBox={x:player.x+8,y:player.y+8,w:player.w-16,h:player.h-10};

    if(rects(playerBox,enemyBox)){
      // si cae encima, mata enemigo
      if(player.vy>120 && player.y+player.h-12 < e.y+18){
        e.dead=true;
        player.vy = player.jump*.55;
        score += 50;
        coins += 2;
        createBurst(e.x+18,e.y+18,"#a850ff",16);
      }else{
        return end();
      }
    }
  }
  enemies = enemies.filter(e=>!e.dead);

  particles.forEach(p=>{
    p.life -= dt;
    p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 520*dt;
  });
  particles = particles.filter(p=>p.life>0);

  clouds.forEach(c=>{
    c.x -= c.sp*dt;
    if(c.x < -180){ c.x = W+180; c.y=rnd(45,H*.33); }
  });

  score = Math.max(score, Math.floor(player.x/15));
  if(player.x > levelWidth - 240) finishLevel();

  cameraX = Math.max(0, Math.min(player.x - W*.33, levelWidth-W));
  if(shake>0) shake *= .86;

  updateHud();
}

function drawPlayer(x,y){
  const s = SKINS[skinIndex];
  const t = player.runTime;
  const bob = player.grounded ? Math.sin(t*16)*2 : 0;
  const run = player.grounded ? Math.sin(t*18)*6 : 0;
  const px = x + player.w/2;
  const py = y + player.h/2 + bob;

  ctx.save();
  ctx.translate(px,py);
  ctx.scale(player.face,1);

  // shadow
  ctx.fillStyle="rgba(0,0,0,.18)";
  ctx.beginPath(); ctx.ellipse(0, player.h/2+8, 28, 8, 0, 0, Math.PI*2); ctx.fill();

  // tail
  ctx.fillStyle=s.body2;
  ctx.beginPath();
  ctx.ellipse(-27,4,20,10, -0.35,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle=s.accent;
  ctx.beginPath(); ctx.ellipse(-39,3,8,7,-0.35,0,Math.PI*2); ctx.fill();

  // legs
  ctx.strokeStyle=s.body2;
  ctx.lineWidth=8;
  ctx.lineCap="round";
  ctx.beginPath();
  ctx.moveTo(-10,18); ctx.lineTo(-16+run,34);
  ctx.moveTo(10,18); ctx.lineTo(16-run,34);
  ctx.stroke();

  // body
  ctx.fillStyle=s.body;
  roundRect(-18,-5,36,38,16,true);

  // belly
  ctx.fillStyle=s.accent;
  ctx.beginPath(); ctx.ellipse(0,13,12,15,0,0,Math.PI*2); ctx.fill();

  // head
  ctx.fillStyle=s.body;
  ctx.beginPath(); ctx.arc(0,-24,24,0,Math.PI*2); ctx.fill();

  // ears
  ctx.beginPath();
  ctx.moveTo(-18,-38); ctx.lineTo(-10,-63); ctx.lineTo(0,-40); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18,-38); ctx.lineTo(10,-63); ctx.lineTo(0,-40); ctx.fill();

  ctx.fillStyle=s.accent;
  ctx.beginPath(); ctx.moveTo(-13,-41); ctx.lineTo(-10,-55); ctx.lineTo(-4,-42); ctx.fill();
  ctx.beginPath(); ctx.moveTo(13,-41); ctx.lineTo(10,-55); ctx.lineTo(4,-42); ctx.fill();

  // face
  ctx.fillStyle=s.accent;
  ctx.beginPath(); ctx.ellipse(0,-16,15,10,0,0,Math.PI*2); ctx.fill();

  ctx.fillStyle="#101010";
  ctx.beginPath(); ctx.arc(-8,-26,3,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(8,-26,3,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(0,-17,3,0,Math.PI*2); ctx.fill();

  ctx.restore();
}

function roundRect(x,y,w,h,r,fill){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  if(fill) ctx.fill();
}

function draw(){
  const sx = shake>0 ? rnd(-shake,shake) : 0;
  const sy = shake>0 ? rnd(-shake,shake) : 0;
  ctx.save();
  ctx.translate(sx,sy);

  const sky = ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,"#68d5ff");
  sky.addColorStop(.6,"#d7f8ff");
  sky.addColorStop(1,"#ffffff");
  ctx.fillStyle=sky;
  ctx.fillRect(-40,-40,W+80,H+80);

  // sun
  ctx.fillStyle="rgba(255,230,95,.9)";
  ctx.beginPath(); ctx.arc(W-70,80,42,0,Math.PI*2); ctx.fill();

  // clouds
  ctx.fillStyle="rgba(255,255,255,.86)";
  for(const c of clouds){
    ctx.beginPath();
    ctx.arc(c.x,c.y,c.s*.45,0,Math.PI*2);
    ctx.arc(c.x+c.s*.35,c.y+5,c.s*.36,0,Math.PI*2);
    ctx.arc(c.x-c.s*.35,c.y+8,c.s*.32,0,Math.PI*2);
    ctx.fill();
  }

  // far mountains
  ctx.fillStyle="#8ad47d";
  for(let i=0;i<14;i++){
    const x=i*430-cameraX*.18;
    ctx.beginPath();
    ctx.moveTo(x,H);
    ctx.lineTo(x+210,H-270);
    ctx.lineTo(x+430,H);
    ctx.fill();
  }

  ctx.fillStyle="#62ba5e";
  for(let i=0;i<12;i++){
    const x=i*520-cameraX*.34;
    ctx.beginPath();
    ctx.moveTo(x,H);
    ctx.lineTo(x+230,H-170);
    ctx.lineTo(x+520,H);
    ctx.fill();
  }

  // platforms
  for(const p of platforms){
    const x=p.x-cameraX, y=p.y;
    if(x+p.w< -80 || x>W+80) continue;

    ctx.fillStyle = p.type==="ground" ? "#76451f" : "#875126";
    ctx.fillRect(x,y,p.w,p.h);
    ctx.fillStyle="#36b842";
    ctx.fillRect(x,y,p.w,12);
    ctx.fillStyle="rgba(255,255,255,.14)";
    for(let gx=x+10; gx<x+p.w; gx+=38){
      ctx.fillRect(gx,y+4,16,4);
    }
  }

  // signs
  for(const s of signs){
    const x=s.x-cameraX; if(x<-80||x>W+80) continue;
    ctx.fillStyle="#8a4b21"; ctx.fillRect(x+22,s.y+20,8,40);
    ctx.fillStyle="#f2d06b"; roundRect(x,s.y,55,30,8,true);
    ctx.fillStyle="#5a3515"; ctx.font="12px Arial"; ctx.textAlign="center"; ctx.fillText(s.text,x+27,s.y+20);
  }

  // coins
  for(const c of coinItems){
    if(c.taken) continue;
    const x=c.x-cameraX, y=c.y;
    const scale = .65 + Math.abs(Math.sin(c.spin))*.35;
    ctx.save();
    ctx.translate(x+15,y+15);
    ctx.scale(scale,1);
    ctx.fillStyle="#ffd441";
    ctx.beginPath(); ctx.arc(0,0,15,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#ffef82"; ctx.beginPath(); ctx.arc(-4,-4,5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#b98200"; ctx.lineWidth=3; ctx.stroke();
    ctx.restore();
  }

  // enemies
  for(const e of enemies){
    const x=e.x-cameraX, y=e.y;
    if(x<-80||x>W+80) continue;
    const bob=Math.sin(e.t*8)*3;
    ctx.fillStyle="#7b2cff";
    ctx.beginPath(); ctx.arc(x+19,y+18+bob,20,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#20102d";
    ctx.beginPath(); ctx.arc(x+11,y+14+bob,4,0,Math.PI*2); ctx.arc(x+27,y+14+bob,4,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#fff";
    ctx.fillRect(x+10,y+27+bob,18,3);
  }

  // portal
  const portalX=levelWidth-150-cameraX;
  if(portalX>-100 && portalX<W+100){
    ctx.save();
    ctx.translate(portalX,groundY-55);
    ctx.rotate(performance.now()/700);
    for(let i=0;i<5;i++){
      ctx.strokeStyle=`rgba(${80+i*30},${220-i*20},255,.75)`;
      ctx.lineWidth=6-i;
      ctx.beginPath();
      ctx.arc(0,0,42-i*6,0,Math.PI*1.6);
      ctx.stroke();
      ctx.rotate(.8);
    }
    ctx.restore();
  }

  drawPlayer(player.x-cameraX, player.y);

  // particles
  for(const p of particles){
    ctx.globalAlpha=Math.max(0,p.life/p.max);
    if(p.text){
      ctx.fillStyle=p.color; ctx.font=`bold ${p.size}px Arial`; ctx.textAlign="center";
      ctx.fillText(p.text,p.x-cameraX,p.y);
    }else{
      ctx.fillStyle=p.color;
      ctx.beginPath(); ctx.arc(p.x-cameraX,p.y,p.size,0,Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  // tutorial overlay
  if(score < 20){
    ctx.fillStyle="rgba(0,0,0,.35)";
    roundRect(16,H-146,W-32,46,18,true);
    ctx.fillStyle="white";
    ctx.font="16px Arial";
    ctx.textAlign="center";
    ctx.fillText("Salta, recoge monedas y pisa enemigos desde arriba.", W/2, H-118);
  }

  ctx.restore();
}

function loop(now){
  if(!running) return;
  const dt=Math.min((now-last)/1000,.033);
  last=now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// input
document.addEventListener("keydown",e=>{
  if(e.code==="Space"||e.code==="ArrowUp") jump();
  if(e.code==="ArrowLeft") moveLeft=true;
  if(e.code==="ArrowRight") moveRight=true;
});
document.addEventListener("keyup",e=>{
  if(e.code==="ArrowLeft") moveLeft=false;
  if(e.code==="ArrowRight") moveRight=false;
});

function hold(btn,on,off){
  btn.addEventListener("pointerdown",e=>{e.preventDefault();on();});
  btn.addEventListener("pointerup",e=>{e.preventDefault();off();});
  btn.addEventListener("pointercancel",e=>{e.preventDefault();off();});
  btn.addEventListener("pointerleave",e=>{e.preventDefault();off();});
}
hold($("leftBtn"),()=>moveLeft=true,()=>moveLeft=false);
hold($("rightBtn"),()=>moveRight=true,()=>moveRight=false);
$("jumpBtn").addEventListener("pointerdown",e=>{e.preventDefault();jump();});
canvas.addEventListener("pointerdown",jump);

$("playBtn").addEventListener("click", start);
$("retryBtn").addEventListener("click", start);
$("homeBtn").addEventListener("click", ()=>{gameOver.classList.add("hidden");menu.classList.remove("hidden");});
$("reviveBtn").addEventListener("click", revive);
$("shopBtn").addEventListener("click", ()=>{
  skinIndex = (skinIndex+1)%SKINS.length;
  localStorage.setItem("jl_skin", skinIndex);
  refreshMenu();
});
