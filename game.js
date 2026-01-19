// --- Firebase Setup (using v8 SDKs) ---
const firebaseConfig = {
  apiKey: "AIzaSyDPugq6o7pbNbxA-1Y758GBeFDCyIBJFys",
  authDomain: "beliefless-91c6a.firebaseapp.com",
  projectId: "beliefless-91c6a",
  storageBucket: "beliefless-91c6a.firebasestorage.app",
  messagingSenderId: "690584073081",
  appId: "1:690584073081:web:8689270160300d6cb235a8",
  measurementId: "G-839N8QLV7Y"
};

// Guard against missing Firebase
let db = null;
if (typeof firebase !== "undefined") {
  firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

// --- Telegram User (safe fallback) ---
const tg = window.Telegram ? window.Telegram.WebApp : {};
const user = tg?.initDataUnsafe?.user;
const playerName = user?.username || user?.first_name || "Guest";

// --- Leaderboard Functions ---
function saveScore(score) {
  if (!db || !user?.id) {
    console.log("Firebase not available or Telegram ID missing");
    return;
  }

  const playerId = String(user.id); // use Telegram ID as doc ID
  const playerRef = db.collection("leaderboard").doc(playerId);

  playerRef.get().then(doc => {
    if (!doc.exists) {
      playerRef.set({
        name: playerName,
        score: score,
        timestamp: firebase.firestore.FieldValue.serverTimestamp()
      });
    } else {
      const data = doc.data();
      if (score > data.score) {
        playerRef.update({
          score: score,
          timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
      }
    }
  });
}

function loadLeaderboard() {
  if (!db) {
    console.log("Firebase not available, leaderboard skipped");
    return;
  }

  db.collection("leaderboard")
    .orderBy("score", "desc")
    .limit(10)
    .onSnapshot(snapshot => {
      const list = document.getElementById("leaderboardList");
      list.innerHTML = "";
      snapshot.forEach(doc => {
        const player = doc.data();
        const li = document.createElement("li");
        li.innerHTML = `<span>${player.name}</span> <span>${player.score}</span>`;
        list.appendChild(li);
      });
    });
}
loadLeaderboard();

// Hide leaderboard modal
function hideLeaderboard(){
  document.getElementById("leaderboardModal").classList.add("hidden");
}

// --- Game Logic ---
(function(){
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  let running = false, started = false;
  let score = 0, best = +localStorage.getItem('bf_best')||0;
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('highscore');
  bestEl.textContent = 'Best: ' + best;

  const belImg = new Image();
  belImg.src = 'assets/beliefless.png';
  const player = {x: 90, y: H/2, vy: 0, r: 18};

  const G = 0.18, THRUST = -0.38, MAX_VY = 4.5;
  const cols = [];
  const GAP = 200, WID = 60;
  let speed = 1.6, spawnTimer = 0;

  const symbols = [
    {ch:'₿', color:'#F7931A'},
    {ch:'Ξ', color:'#627EEA'},
    {ch:'◎', color:'#14F195'},
    {ch:'Ð', color:'#C2A633'},
    {ch:'₮', color:'#50AF95'},
  ];

  function reset(){
    score=0; speed=1.6; player.y=H/2; player.vy=0;
    cols.length=0; spawnTimer=0; started=true; running=true;
    scoreEl.textContent=score;
  }

  function belLogo(x,y,r){
    ctx.save(); ctx.translate(x,y);
    ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.clip();
    if(belImg.complete){ const s=r*2; ctx.drawImage(belImg, -s/2, -s/2, s, s); }
    else { ctx.fillStyle='#e2a200'; ctx.fillRect(-r,-r,2*r,2*r); }
    ctx.restore();
  }

  function spawnCol(){
    const m=40;
    const holeY=m+Math.random()*(H-m*2-GAP);
    const sTop=symbols[Math.random()*symbols.length|0];
    const sBot=symbols[Math.random()*symbols.length|0];
    cols.push({x:W+20,holeY,passed:false,sTop,sBot});
  }

  function update(){
    if(!running){ draw(false); return; }
    player.vy = Math.min(MAX_VY, player.vy + G);
    if(pressing) player.vy += THRUST;
    player.y += player.vy;
    player.vy *= 0.995;

    if(player.y - player.r < 0 || player.y + player.r > H){ die(); }

    if(--spawnTimer<=0){
      spawnCol(); spawnTimer=160;
      if(speed<2.6) speed+=0.006;
    }

    for(let i=cols.length-1;i>=0;i--){
      const c=cols[i]; c.x -= speed;
      if(!c.passed && c.x + WID < player.x - player.r){
        c.passed=true; score++; scoreEl.textContent=score;
      }
      if(c.x + WID < -10) cols.splice(i,1);
      const top={x:c.x,y:0,w:WID,h:c.holeY};
      const bot={x:c.x,y:c.holeY+GAP,w:WID,h:H-(c.holeY+GAP)};
      if(hit(player,top) || hit(player,bot)) die();
    }
    draw(true); requestAnimationFrame(update);
  }

  function hit(circ, rect){
    const cx=Math.max(rect.x, Math.min(circ.x, rect.x+rect.w));
    const cy=Math.max(rect.y, Math.min(circ.y, rect.y+rect.h));
    const dx=circ.x-cx, dy=circ.y-cy;
    return (dx*dx+dy*dy)<(circ.r*circ.r);
  }

  function draw(active){
    ctx.fillStyle='#0b0b0f'; ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=.15;
    for(let i=0;i<40;i++){
      ctx.fillStyle='#fff';
      ctx.fillRect((i*97)%W,(i*53)%H,2,2);
    }
    ctx.globalAlpha=1;
    cols.forEach(c=>{
      ctx.fillStyle='#1f2330';
      ctx.fillRect(c.x,0,WID,c.holeY);
      ctx.fillRect(c.x,c.holeY+GAP,WID,H-(c.holeY+GAP));
      ctx.fillStyle=c.sTop.color; ctx.font='20px system-ui,Segoe UI,Arial'; ctx.textAlign='center';
      for(let y=22;y<c.holeY;y+=26){ ctx.fillText(c.sTop.ch, c.x+WID/2, y); }
      ctx.fillStyle=c.sBot.color;
      for(let y=c.holeY+GAP+22;y<H;y+=26){ ctx.fillText(c.sBot.ch, c.x+WID/2, y); }
    });
    belLogo(player.x, player.y, player.r);
    if(!active){
      ctx.fillStyle='rgba(0,0,0,.5)';
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#fff';
      ctx.font='bold 22px system-ui,Segoe UI,Arial';
      ctx.textAlign='center';
      ctx.fillText('Tap/Press to float', W/2, H/2-8);
      ctx.font='14px system-ui,Segoe UI,Arial';
      ctx.fillText('Dodge other coins. Believe less.', W/2, H/2+18);
    }
  }

  function die(){
    running=false; started=false;
    if(score>best){
      best=score;
      localStorage.setItem('bf_best',best);
      bestEl.textContent='Best: '+best;
    }
    ctx.fillStyle='rgba(255,0,0,.35)';
    ctx.fillRect(0,0,W,H);

    // Save score safely
    saveScore(score);

    // Show leaderboard modal
    document.getElementById("finalScore").textContent = score;
    document.getElementById("leaderboardModal").classList.remove("hidden");

    // Refresh leaderboard
    loadLeaderboard();
  }

  // Duplicate declaration removed
  function press(e){ e.preventDefault(); pressing=true; if(!started){ reset(); requestAnimationFrame(update);} }
  function release(e){ e.preventDefault(); pressing=false; }

  canvas.addEventListener('mousedown', press);
  canvas.addEventListener('mouseup', release);
  canvas.addEventListener('mouseleave', release);
  canvas.addEventListener('touchstart', press, {passive:false});
  canvas.addEventListener('touchend', release, {passive:false});

  function hit(circ, rect){
    const cx=Math.max(rect.x, Math.min(circ.x, rect.x+rect.w));
    const cy=Math.max(rect.y, Math.min(circ.y, rect.y+rect.h));
    const dx=circ.x-cx, dy=circ.y-cy;
    return (dx*dx+dy*dy)<(circ.r*circ.r);
  }

  function draw(active){
    ctx.fillStyle='#0b0b0f'; ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=.15;
    for(let i=0;i<40;i++){
      ctx.fillStyle='#fff';
      ctx.fillRect((i*97)%W,(i*53)%H,2,2);
    }
    ctx.globalAlpha=1;
    cols.forEach(c=>{
      ctx.fillStyle='#1f2330';
      ctx.fillRect(c.x,0,WID,c.holeY);
      ctx.fillRect(c.x,c.holeY+GAP,WID,H-(c.holeY+GAP));
      ctx.fillStyle=c.sTop.color; ctx.font='20px system-ui,Segoe UI,Arial'; ctx.textAlign='center';
      for(let y=22;y<c.holeY;y+=26){ ctx.fillText(c.sTop.ch, c.x+WID/2, y); }
      ctx.fillStyle=c.sBot.color;
      for(let y=c.holeY+GAP+22;y<H;y+=26){ ctx.fillText(c.sBot.ch, c.x+WID/2, y); }
    });
    belLogo(player.x, player.y, player.r);
    if(!active){
      ctx.fillStyle='rgba(0,0,0,.5)';
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#fff';
      ctx.font='bold 22px system-ui,Segoe UI,Arial';
      ctx.textAlign='center';
      ctx.fillText('Tap/Press to float', W/2, H/2-8);
      ctx.font='14px system-ui,Segoe UI,Arial';
      ctx.fillText('Dodge other coins. Believe less.', W/2, H/2+18);
    }
  }

  function die(){
    running=false; started=false;
    if(score>best){
      best=score;
      localStorage.setItem('bf_best',best);
      bestEl.textContent='Best: '+best;
    }
    ctx.fillStyle='rgba(255,0,0,.35)';
    ctx.fillRect(0,0,W,H);

    // Save score safely
    saveScore(score);

    // Show leaderboard modal
    document.getElementById("finalScore").textContent = score;
    document.getElementById("leaderboardModal").classList.remove("hidden");

    // Refresh leaderboard
    loadLeaderboard();
  }

  let pressing=false;
  function press(e){ e.preventDefault(); pressing=true; if(!started){ reset(); requestAnimationFrame(update);} }
  function release(e){ e.preventDefault(); pressing=false; }

  canvas.addEventListener('mousedown', press);
  canvas.addEventListener('mouseup', release);
  canvas.addEventListener('mouseleave', release);
  canvas.addEventListener('touchstart', press, {passive:false});
  canvas.addEventListener('touchend', release, {passive:false});
  window.addEventListener('keydown', e => { 
    if(e.code === 'Space') press(e); 
  });
  window.addEventListener('keyup', e => { 
    if(e.code === 'Space') release(e); 
  });


  requestAnimationFrame(update);

})();

