const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game state
const game = {
  state: 'playing', // 'playing', 'busted', or 'wasted'
  money: 0,
  startTime: Date.now(),
  endTime: null,
  policeDistance: 150, // meters
  speed: 4, // base scrolling speed
  baseSpeed: 4,
  roadCurve: 0, // current curve amount
  roadCurveSpeed: 0,
  roadCurveTarget: 0,
  roadWidth: 300,
  curveProgress: 0, // for animating the curve
  timeSinceLastHit: 0,
  policeFlashTimer: 0,
};

// Player car
const player = {
  x: canvas.width / 2 - 20,
  y: canvas.height - 150,
  width: 40,
  height: 70,
  speed: 6,
  slowdownTimer: 0,
  rotation: 0,
};

// Input
const keys = {
  left: false,
  right: false,
};

// Game entities
let pedestrians = [];
let obstacles = [];
let moneyDrops = [];
let bloodSplatters = [];
let roadSegments = [];

// Initialize road segments
for (let i = 0; i < 20; i++) {
  roadSegments.push({
    y: i * 40,
    centerLine: false,
  });
}

// Pedestrian types
const pedTypes = [
  { name: 'man', colors: { head: '#fdb', body: '#00f', legs: '#333' } },
  { name: 'woman', colors: { head: '#fdb', body: '#f0f', legs: '#fdb' } },
  { name: 'man2', colors: { head: '#db9', body: '#0a0', legs: '#333' } },
  { name: 'woman2', colors: { head: '#fdb', body: '#f00', legs: '#fdb' } },
];

// Calculate road offset at a given Y position based on curve
function getRoadOffsetAtY(y) {
  const curveInfluence = 1 - (y / canvas.height); // More curve at top
  return canvas.width / 2 + game.roadCurve * curveInfluence * 200;
}

// Spawn pedestrians
function spawnPedestrian() {
  const type = pedTypes[Math.floor(Math.random() * pedTypes.length)];
  const roadOffset = getRoadOffsetAtY(-40);
  const roadLeft = roadOffset - game.roadWidth / 2;
  const x = roadLeft + 30 + Math.random() * (game.roadWidth - 60);

  pedestrians.push({
    x,
    y: -40,
    width: 35,
    height: 45,
    hit: false,
    type,
  });
}

// Spawn obstacles
function spawnObstacle() {
  const roadOffset = getRoadOffsetAtY(-40);
  const roadLeft = roadOffset - game.roadWidth / 2;
  const x = roadLeft + 30 + Math.random() * (game.roadWidth - 60);
  const type = Math.random() > 0.5 ? 'hydrant' : 'mailbox';

  obstacles.push({
    x,
    y: -40,
    width: 35,
    height: 40,
    type,
    hit: false,
  });
}

// Collision detection
function checkCollision(rect1, rect2) {
  return (
    rect1.x < rect2.x + rect2.width &&
    rect1.x + rect1.width > rect2.x &&
    rect1.y < rect2.y + rect2.height &&
    rect1.y + rect1.height > rect2.y
  );
}

// Check if player hit road edges
function checkRoadEdgeCollision() {
  const roadOffset = getRoadOffsetAtY(player.y + player.height / 2);
  const roadLeft = roadOffset - game.roadWidth / 2;
  const roadRight = roadOffset + game.roadWidth / 2;

  if (player.x < roadLeft - 10 || player.x + player.width > roadRight + 10) {
    game.state = 'wasted';
    game.endTime = Date.now();
  }
}

// Draw functions
function drawRoad() {
  // Background (grass/buildings area)
  ctx.fillStyle = '#2a5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw road as curved segments
  for (let y = 0; y < canvas.height; y += 10) {
    const roadOffset = getRoadOffsetAtY(y);
    const roadLeft = roadOffset - game.roadWidth / 2;
    const roadRight = roadOffset + game.roadWidth / 2;

    // Road surface
    ctx.fillStyle = '#333';
    ctx.fillRect(roadLeft, y, game.roadWidth, 11);

    // Sidewalk edges
    ctx.fillStyle = '#666';
    ctx.fillRect(roadLeft - 10, y, 10, 11);
    ctx.fillRect(roadRight, y, 10, 11);
  }

  // Draw center lines
  roadSegments.forEach(segment => {
    const roadOffset = getRoadOffsetAtY(segment.y);
    ctx.fillStyle = '#ff0';
    ctx.fillRect(roadOffset - 5, segment.y, 10, 30);
  });

  // Draw buildings on sides
  for (let y = 0; y < canvas.height; y += 80) {
    const roadOffset = getRoadOffsetAtY(y);
    const roadLeft = roadOffset - game.roadWidth / 2;
    const roadRight = roadOffset + game.roadWidth / 2;

    const elapsed = (Date.now() - game.startTime) / 1000;
    const difficulty = Math.min(elapsed / 60, 1);
    const jutAmount = Math.random() * difficulty * 40;

    // Left buildings
    ctx.fillStyle = '#555';
    ctx.fillRect(0, y, roadLeft - 10 - jutAmount, 80);

    // Windows on left
    ctx.fillStyle = '#fd0';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(20 + i * 30, y + 15, 12, 12);
      ctx.fillRect(20 + i * 30, y + 35, 12, 12);
      ctx.fillRect(20 + i * 30, y + 55, 12, 12);
    }

    // Right buildings
    ctx.fillStyle = '#666';
    ctx.fillRect(roadRight + 10 + jutAmount, y, canvas.width, 80);

    // Windows on right
    ctx.fillStyle = '#fd0';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(roadRight + 30 + jutAmount + i * 30, y + 15, 12, 12);
      ctx.fillRect(roadRight + 30 + jutAmount + i * 30, y + 35, 12, 12);
      ctx.fillRect(roadRight + 30 + jutAmount + i * 30, y + 55, 12, 12);
    }
  }
}

function drawPlayer() {
  ctx.save();

  // Calculate rotation based on road curve
  const roadOffset = getRoadOffsetAtY(player.y);
  const roadOffsetAhead = getRoadOffsetAtY(player.y - 50);
  const angle = (roadOffsetAhead - roadOffset) / 100;
  player.rotation = angle;

  // Translate to player center, rotate, then draw
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.rotate(angle);
  ctx.translate(-player.width / 2, -player.height / 2);

  // Car body
  ctx.fillStyle = '#c00';
  ctx.fillRect(0, 0, player.width, player.height);

  // Car outline
  ctx.strokeStyle = '#800';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, player.width, player.height);

  // Car windows
  ctx.fillStyle = '#68d';
  ctx.fillRect(5, 8, player.width - 10, 25);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 8, player.width - 10, 25);

  // Hood detail
  ctx.fillStyle = '#a00';
  ctx.fillRect(5, 45, player.width - 10, 3);

  // Car wheels
  ctx.fillStyle = '#222';
  ctx.fillRect(-4, 12, 6, 18);
  ctx.fillRect(player.width - 2, 12, 6, 18);
  ctx.fillRect(-4, 45, 6, 18);
  ctx.fillRect(player.width - 2, 45, 6, 18);

  // Wheel hubs
  ctx.fillStyle = '#555';
  ctx.fillRect(-3, 17, 4, 8);
  ctx.fillRect(player.width - 1, 17, 4, 8);
  ctx.fillRect(-3, 50, 4, 8);
  ctx.fillRect(player.width - 1, 50, 4, 8);

  ctx.restore();
}

function drawPedestrians() {
  pedestrians.forEach(ped => {
    if (!ped.hit) {
      const colors = ped.type.colors;
      const isWoman = ped.type.name.includes('woman');

      // Head
      ctx.fillStyle = colors.head;
      ctx.fillRect(ped.x + 12, ped.y, 12, 12);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.strokeRect(ped.x + 12, ped.y, 12, 12);

      // Hair
      ctx.fillStyle = Math.random() > 0.5 ? '#420' : '#000';
      ctx.fillRect(ped.x + 12, ped.y - 3, 12, 5);

      // Body
      ctx.fillStyle = colors.body;
      if (isWoman) {
        // Dress/skirt
        ctx.fillRect(ped.x + 8, ped.y + 12, 20, 20);
        ctx.fillRect(ped.x + 5, ped.y + 20, 26, 8);
      } else {
        // Shirt
        ctx.fillRect(ped.x + 10, ped.y + 12, 16, 18);
      }
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.strokeRect(ped.x + 8, ped.y + 12, 20, 20);

      // Legs
      ctx.fillStyle = colors.legs;
      ctx.fillRect(ped.x + 10, ped.y + 32, 6, 12);
      ctx.fillRect(ped.x + 20, ped.y + 32, 6, 12);

      // Arms
      ctx.fillStyle = colors.head;
      ctx.fillRect(ped.x + 6, ped.y + 14, 4, 10);
      ctx.fillRect(ped.x + 26, ped.y + 14, 4, 10);
    }
  });
}

function drawObstacles() {
  obstacles.forEach(obs => {
    if (!obs.hit) {
      if (obs.type === 'hydrant') {
        // Fire hydrant base
        ctx.fillStyle = '#800';
        ctx.fillRect(obs.x + 10, obs.y + 25, 16, 8);

        // Hydrant body
        ctx.fillStyle = '#e00';
        ctx.fillRect(obs.x + 8, obs.y + 10, 20, 18);
        ctx.strokeStyle = '#a00';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x + 8, obs.y + 10, 20, 18);

        // Hydrant top
        ctx.fillStyle = '#e00';
        ctx.fillRect(obs.x + 11, obs.y + 5, 14, 8);

        // Side valves
        ctx.fillStyle = '#ff0';
        ctx.fillRect(obs.x + 3, obs.y + 14, 7, 8);
        ctx.fillRect(obs.x + 26, obs.y + 14, 7, 8);

        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.strokeRect(obs.x + 3, obs.y + 14, 7, 8);
        ctx.strokeRect(obs.x + 26, obs.y + 14, 7, 8);
      } else {
        // Mailbox post
        ctx.fillStyle = '#444';
        ctx.fillRect(obs.x + 14, obs.y + 15, 8, 20);

        // Mailbox box
        ctx.fillStyle = '#03c';
        ctx.fillRect(obs.x + 5, obs.y, 26, 18);
        ctx.strokeStyle = '#025';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x + 5, obs.y, 26, 18);

        // Mail slot
        ctx.fillStyle = '#fff';
        ctx.fillRect(obs.x + 8, obs.y + 6, 20, 3);

        // Flag
        ctx.fillStyle = '#f00';
        ctx.fillRect(obs.x + 28, obs.y + 2, 6, 8);
      }
    }
  });
}

function drawBloodSplatters() {
  bloodSplatters.forEach(splat => {
    ctx.fillStyle = `rgba(139, 0, 0, ${splat.opacity})`;
    ctx.beginPath();
    ctx.arc(splat.x, splat.y, splat.size, 0, Math.PI * 2);
    ctx.fill();

    // Additional splatter dots
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(splat.x + splat.splats[i].x, splat.y + splat.splats[i].y, splat.size / 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawMoneyDrops() {
  moneyDrops.forEach(drop => {
    // Cash bill
    ctx.fillStyle = '#0c0';
    ctx.fillRect(drop.x - 10, drop.y - 5, 20, 10);
    ctx.strokeStyle = '#050';
    ctx.lineWidth = 1;
    ctx.strokeRect(drop.x - 10, drop.y - 5, 20, 10);

    // Dollar sign
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Arial';
    ctx.fillText('$', drop.x - 3, drop.y + 2);
  });
}

function drawPolice() {
  // Always show police, positioned based on distance
  // Distance: 150m = just below screen, 0m = right behind player
  const policeY = player.y + 100 + (game.policeDistance * 3);
  const roadOffset = getRoadOffsetAtY(policeY);
  const policeX = roadOffset - 20;

  // Scale police car based on distance
  const scale = Math.max(0.5, 1 - (game.policeDistance / 300));
  const scaledWidth = 40 * scale;
  const scaledHeight = 70 * scale;

  // Flashing light intensity
  const flashSpeed = game.policeDistance < 50 ? 0.4 : 0.2;
  const intensity = Math.sin(game.policeFlashTimer * flashSpeed);
  const isRed = intensity > 0;

  // Draw glow first (when close enough)
  if (game.policeDistance < 100) {
    const glowSize = (100 - game.policeDistance) / 100;
    const glowOpacity = Math.abs(intensity) * glowSize * 0.4;

    ctx.fillStyle = isRed ?
      `rgba(255, 0, 0, ${glowOpacity})` :
      `rgba(0, 0, 255, ${glowOpacity})`;

    // Large glow area
    ctx.beginPath();
    ctx.arc(policeX + scaledWidth / 2, policeY + 15, 60 * scale * glowSize, 0, Math.PI * 2);
    ctx.fill();
  }

  // Police car body
  ctx.fillStyle = '#fff';
  ctx.fillRect(policeX, policeY, scaledWidth, scaledHeight);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2 * scale;
  ctx.strokeRect(policeX, policeY, scaledWidth, scaledHeight);

  // Police stripe
  ctx.fillStyle = '#00f';
  ctx.fillRect(policeX + 5 * scale, policeY + 30 * scale, 30 * scale, 8 * scale);

  // Windows
  ctx.fillStyle = '#333';
  ctx.fillRect(policeX + 5 * scale, policeY + 8 * scale, 30 * scale, 18 * scale);

  // Wheels
  ctx.fillStyle = '#000';
  ctx.fillRect(policeX - 4 * scale, policeY + 12 * scale, 6 * scale, 15 * scale);
  ctx.fillRect(policeX + 38 * scale, policeY + 12 * scale, 6 * scale, 15 * scale);
  ctx.fillRect(policeX - 4 * scale, policeY + 45 * scale, 6 * scale, 15 * scale);
  ctx.fillRect(policeX + 38 * scale, policeY + 45 * scale, 6 * scale, 15 * scale);

  // Flashing lights on top
  const lightOpacity = Math.abs(intensity);
  ctx.fillStyle = isRed ?
    `rgba(255, 0, 0, ${lightOpacity})` :
    `rgba(0, 0, 255, ${lightOpacity})`;

  ctx.fillRect(policeX + 8 * scale, policeY + 2 * scale, 10 * scale, 6 * scale);
  ctx.fillRect(policeX + 22 * scale, policeY + 2 * scale, 10 * scale, 6 * scale);

  // Brighter light bar when very close
  if (game.policeDistance < 50) {
    ctx.fillStyle = isRed ?
      `rgba(255, 100, 100, ${lightOpacity})` :
      `rgba(100, 100, 255, ${lightOpacity})`;
    ctx.fillRect(policeX + 5 * scale, policeY, 30 * scale, 8 * scale);
  }
}

function drawUI() {
  const money = document.getElementById('money');
  const time = document.getElementById('time');
  const policeDistance = document.getElementById('police-distance');

  money.textContent = `$${game.money}`;

  const elapsed = game.endTime ?
    Math.floor((game.endTime - game.startTime) / 1000) :
    Math.floor((Date.now() - game.startTime) / 1000);
  time.textContent = `${elapsed}s`;

  policeDistance.textContent = `Police: ${Math.max(0, Math.floor(game.policeDistance))}m`;

  // Change color based on distance
  if (game.policeDistance < 30) {
    policeDistance.style.color = '#f00';
    policeDistance.style.animation = 'pulse 0.5s infinite';
  } else if (game.policeDistance < 60) {
    policeDistance.style.color = '#fa0';
  } else {
    policeDistance.style.color = '#fff';
    policeDistance.style.animation = 'none';
  }
}

function drawGameOverScreen() {
  // Darken screen
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Title text
  ctx.fillStyle = game.state === 'wasted' ? '#f00' : '#00f';
  ctx.font = 'bold 70px Arial';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 4;
  ctx.strokeText(game.state === 'wasted' ? 'WASTED' : 'BUSTED', canvas.width / 2, canvas.height / 2 - 50);
  ctx.fillText(game.state === 'wasted' ? 'WASTED' : 'BUSTED', canvas.width / 2, canvas.height / 2 - 50);

  // Stats
  ctx.fillStyle = '#fff';
  ctx.font = '24px Arial';
  const elapsed = Math.floor((game.endTime - game.startTime) / 1000);
  ctx.fillText(`Time Survived: ${elapsed}s`, canvas.width / 2, canvas.height / 2 + 30);
  ctx.fillText(`Cash Earned: $${game.money}`, canvas.width / 2, canvas.height / 2 + 65);

  ctx.font = '18px Arial';
  ctx.fillStyle = '#aaa';
  ctx.fillText('Refresh to play again', canvas.width / 2, canvas.height / 2 + 120);

  ctx.textAlign = 'left';
}

// Update functions
function updatePlayer() {
  // Apply slowdown
  let speed = player.speed;
  if (player.slowdownTimer > 0) {
    speed *= 0.4;
    player.slowdownTimer--;
  }

  if (keys.left) {
    player.x -= speed;
  }
  if (keys.right) {
    player.x += speed;
  }
}

function updateRoad() {
  // Update road segments
  roadSegments.forEach(segment => {
    segment.y += game.speed;
    if (segment.y > canvas.height) {
      segment.y = -30;
    }
  });

  // Update curve progress
  game.curveProgress += game.speed / 100;

  // Change curve target periodically
  if (Math.random() < 0.01) {
    game.roadCurveTarget = (Math.random() - 0.5) * 2;
  }

  // Smoothly interpolate curve
  game.roadCurve += (game.roadCurveTarget - game.roadCurve) * 0.02;
}

function updateDifficulty() {
  const elapsed = (Date.now() - game.startTime) / 1000;

  // Increase speed over time
  game.speed = game.baseSpeed + elapsed * 0.05;
  game.speed = Math.min(game.speed, 10);

  // Narrow road over time
  const difficulty = Math.min(elapsed / 60, 1);
  game.roadWidth = 300 - difficulty * 120;
}

function updatePedestrians() {
  pedestrians.forEach(ped => {
    ped.y += game.speed;

    // Check collision with player
    if (!ped.hit && checkCollision(player, ped)) {
      ped.hit = true;
      game.money += 50;

      // Create blood splatter
      bloodSplatters.push({
        x: ped.x + ped.width / 2,
        y: ped.y + ped.height / 2,
        size: 15,
        opacity: 1,
        life: 60,
        splats: Array(5).fill().map(() => ({
          x: (Math.random() - 0.5) * 30,
          y: (Math.random() - 0.5) * 30,
        })),
      });

      // Create bouncing money drops
      for (let i = 0; i < 3; i++) {
        moneyDrops.push({
          x: ped.x + ped.width / 2,
          y: ped.y + ped.height / 2,
          vx: (Math.random() - 0.5) * 4,
          vy: -3 - Math.random() * 3,
          life: 80,
        });
      }

      game.timeSinceLastHit = 0;
    }
  });

  // Remove off-screen pedestrians
  pedestrians = pedestrians.filter(ped => ped.y < canvas.height + 50);
}

function updateObstacles() {
  obstacles.forEach(obs => {
    obs.y += game.speed;

    // Check collision with player
    if (!obs.hit && checkCollision(player, obs)) {
      obs.hit = true;
      game.policeDistance -= 25; // Police get much closer!
      player.slowdownTimer = 30; // Slow down for 30 frames
      game.timeSinceLastHit = 0;

      // Check if busted
      if (game.policeDistance <= 0) {
        game.state = 'busted';
        game.endTime = Date.now();
      }
    }
  });

  // Remove off-screen obstacles
  obstacles = obstacles.filter(obs => obs.y < canvas.height + 50);
}

function updateMoneyDrops() {
  moneyDrops.forEach(drop => {
    drop.x += drop.vx;
    drop.y += drop.vy;
    drop.vy += 0.2; // Gravity
    drop.life--;

    // Bounce on ground
    if (drop.y > canvas.height - 20) {
      drop.y = canvas.height - 20;
      drop.vy *= -0.5;
      drop.vx *= 0.8;
    }
  });

  moneyDrops = moneyDrops.filter(drop => drop.life > 0);
}

function updateBloodSplatters() {
  bloodSplatters.forEach(splat => {
    splat.y += game.speed;
    splat.life--;
    splat.opacity = splat.life / 60;
  });

  bloodSplatters = bloodSplatters.filter(splat => splat.life > 0);
}

function updatePolice() {
  game.timeSinceLastHit++;
  game.policeFlashTimer++;

  // Police get further if you're clean for a while
  if (game.timeSinceLastHit > 120) {
    game.policeDistance += 0.05;
    game.policeDistance = Math.min(game.policeDistance, 150);
  } else {
    // Police slowly get closer over time
    game.policeDistance -= 0.03;
  }

  if (game.policeDistance <= 0) {
    game.state = 'busted';
    game.endTime = Date.now();
  }
}

// Spawn timers
let pedestrianSpawnTimer = 0;
let obstacleSpawnTimer = 0;

function spawn() {
  pedestrianSpawnTimer++;
  obstacleSpawnTimer++;

  const spawnRate = Math.max(30, 60 - (Date.now() - game.startTime) / 1000);

  if (pedestrianSpawnTimer > spawnRate) {
    spawnPedestrian();
    pedestrianSpawnTimer = 0;
  }

  if (obstacleSpawnTimer > spawnRate * 2) {
    spawnObstacle();
    obstacleSpawnTimer = 0;
  }
}

// Game loop
function gameLoop() {
  if (game.state === 'playing') {
    // Update
    updatePlayer();
    updateRoad();
    updateDifficulty();
    updatePedestrians();
    updateObstacles();
    updateMoneyDrops();
    updateBloodSplatters();
    updatePolice();
    checkRoadEdgeCollision();
    spawn();

    // Draw
    drawRoad();
    drawBloodSplatters();
    drawPedestrians();
    drawObstacles();
    drawMoneyDrops();
    drawPolice();
    drawPlayer();
    drawUI();
  } else if (game.state === 'busted' || game.state === 'wasted') {
    drawGameOverScreen();
  }

  requestAnimationFrame(gameLoop);
}

// Input handlers
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') keys.left = true;
  if (e.key === 'ArrowRight') keys.right = true;
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft') keys.left = false;
  if (e.key === 'ArrowRight') keys.right = false;
});

// Start game
gameLoop();
