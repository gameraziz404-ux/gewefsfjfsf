const express = require('express');
const { WebSocketServer } = require('ws');
const { createServer } = require('http');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, '../public')));

// ─── Game Constants ───────────────────────────────────────────────────────────
const TICK_RATE = 20; // ms per tick (50 ticks/sec)
const MAP_SIZE = 1000;
const CELL = 80;
const COLS = MAP_SIZE / CELL;
const BULLET_SPEED = 16;
const PLAYER_SPEED = 3.2;
const MAX_HP = 100;
const BULLET_DAMAGE = 22;
const RESPAWN_TICKS = 150; // 3 seconds at 50tps

// ─── Map Layout ───────────────────────────────────────────────────────────────
const MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,1,0,0,0,0,0,0,1],
  [1,0,1,1,0,0,0,1,1,0,1,0,1],
  [1,0,1,0,0,1,0,0,0,0,1,0,1],
  [1,0,0,0,1,1,0,1,0,0,0,0,1],
  [1,1,0,0,0,0,0,0,0,0,0,1,1],
  [1,0,0,1,0,0,0,0,0,1,0,0,1],
  [1,0,1,1,0,1,0,0,1,1,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,1,0,0,1,0,1,0,0,1,0,1],
  [1,0,1,0,1,0,0,0,1,0,0,0,1],
  [1,0,0,0,0,0,1,0,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1],
];

const SPAWN_POINTS = [
  {x:120,y:120},{x:400,y:120},{x:820,y:120},
  {x:120,y:400},{x:820,y:400},
  {x:120,y:820},{x:400,y:820},{x:820,y:820},
  {x:500,y:500},{x:250,y:650},{x:700,y:250},
];

function isSolid(wx, wy) {
  const cx = Math.floor(wx / CELL);
  const cy = Math.floor(wy / CELL);
  if (cx < 0 || cy < 0 || cx >= COLS || cy >= MAP.length) return true;
  return (MAP[cy] && MAP[cy][cx]) === 1;
}

function collidesWithWall(x, y, r = 10) {
  return isSolid(x-r,y-r) || isSolid(x+r,y-r) ||
         isSolid(x-r,y+r) || isSolid(x+r,y+r);
}

// ─── Game State ───────────────────────────────────────────────────────────────
const players = new Map();   // id -> player obj
const bullets = new Map();   // id -> bullet obj
let bulletSeq = 0;

function getSpawn() {
  return SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
}

function createPlayer(id, name) {
  const sp = getSpawn();
  return {
    id, name,
    x: sp.x, y: sp.y,
    angle: Math.random() * Math.PI * 2,
    hp: MAX_HP,
    dead: false,
    respawnTicks: 0,
    kills: 0,
    deaths: 0,
    ammo: 30,
    reserve: 90,
    reloading: false,
    reloadTicks: 0,
    shootCooldown: 0,
    vx: 0, vy: 0,
  };
}

// ─── Game Loop ────────────────────────────────────────────────────────────────
function tick() {
  const events = [];

  // Update bullets
  for (const [bid, b] of bullets) {
    b.x += Math.cos(b.angle) * BULLET_SPEED;
    b.y += Math.sin(b.angle) * BULLET_SPEED;
    b.life--;

    if (b.life <= 0 || isSolid(b.x, b.y)) {
      bullets.delete(bid);
      events.push({ type: 'bulletRemove', id: bid, x: b.x, y: b.y });
      continue;
    }

    // Check player hits
    let hit = false;
    for (const [pid, p] of players) {
      if (pid === b.ownerId || p.dead) continue;
      const dx = p.x - b.x, dy = p.y - b.y;
      if (dx*dx + dy*dy < 400) {
        p.hp -= BULLET_DAMAGE + (Math.random() * 8 | 0);
        hit = true;
        bullets.delete(bid);

        if (p.hp <= 0) {
          p.hp = 0;
          p.dead = true;
          p.deaths++;
          p.respawnTicks = RESPAWN_TICKS;
          const killer = players.get(b.ownerId);
          if (killer) {
            killer.kills++;
            events.push({
              type: 'kill',
              killerId: killer.id,
              killerName: killer.name,
              victimId: p.id,
              victimName: p.name,
            });
          }
          events.push({ type: 'playerDied', id: p.id, x: p.x, y: p.y });
        } else {
          events.push({ type: 'hit', id: p.id, hp: p.hp, x: b.x, y: b.y });
        }
        events.push({ type: 'bulletRemove', id: bid, x: b.x, y: b.y });
        break;
      }
    }
  }

  // Update players
  for (const [pid, p] of players) {
    if (p.dead) {
      p.respawnTicks--;
      if (p.respawnTicks <= 0) {
        const sp = getSpawn();
        p.x = sp.x; p.y = sp.y;
        p.hp = MAX_HP;
        p.dead = false;
        p.ammo = 30; p.reserve = 90;
        p.reloading = false;
        events.push({ type: 'respawn', id: p.id, x: p.x, y: p.y });
      }
      continue;
    }
    if (p.shootCooldown > 0) p.shootCooldown--;
    if (p.reloading) {
      p.reloadTicks--;
      if (p.reloadTicks <= 0) {
        p.reloading = false;
        const add = Math.min(30 - p.ammo, p.reserve);
        p.ammo += add; p.reserve -= add;
        events.push({ type: 'reloaded', id: p.id, ammo: p.ammo, reserve: p.reserve });
      }
    }
  }

  // Broadcast state snapshot every tick
  const snapshot = {
    type: 'state',
    players: [...players.values()].map(p => ({
      id: p.id, name: p.name,
      x: p.x, y: p.y, angle: p.angle,
      hp: p.hp, dead: p.dead,
      kills: p.kills, deaths: p.deaths,
    })),
    bullets: [...bullets.values()].map(b => ({
      id: b.id, x: b.x, y: b.y, angle: b.angle,
    })),
    events,
  };

  broadcast(snapshot);
}

setInterval(tick, TICK_RATE);

// ─── WebSocket Handling ───────────────────────────────────────────────────────
function broadcast(data, excludeId = null) {
  const msg = JSON.stringify(data);
  for (const [id, p] of players) {
    if (id === excludeId) continue;
    if (p._ws && p._ws.readyState === 1) p._ws.send(msg);
  }
}

wss.on('connection', (ws) => {
  const id = uuidv4();
  ws.playerId = id;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {
      case 'join': {
        const name = (msg.name || 'Player').slice(0, 16);
        const p = createPlayer(id, name);
        p._ws = ws;
        players.set(id, p);

        // Send init to this player
        ws.send(JSON.stringify({
          type: 'init',
          playerId: id,
          map: MAP,
          mapSize: MAP_SIZE,
          cellSize: CELL,
          players: [...players.values()].map(p => ({
            id: p.id, name: p.name,
            x: p.x, y: p.y, angle: p.angle,
            hp: p.hp, dead: p.dead,
            kills: p.kills, deaths: p.deaths,
          })),
        }));

        // Announce join
        broadcast({ type: 'playerJoined', id, name, x: p.x, y: p.y }, id);
        console.log(`[+] ${name} joined (${players.size} players)`);
        break;
      }

      case 'move': {
        const p = players.get(id);
        if (!p || p.dead) break;
        // Validate movement (server-authoritative clamping)
        let nx = msg.x, ny = msg.y;
        if (!collidesWithWall(nx, ny)) {
          p.x = nx; p.y = ny;
        }
        p.angle = msg.angle;
        break;
      }

      case 'shoot': {
        const p = players.get(id);
        if (!p || p.dead || p.reloading || p.shootCooldown > 0 || p.ammo <= 0) break;
        p.ammo--;
        p.shootCooldown = 12;
        if (p.ammo === 0 && p.reserve > 0) {
          // Auto-reload
          p.reloading = true;
          p.reloadTicks = 120;
        }
        const bId = `b_${bulletSeq++}`;
        bullets.set(bId, {
          id: bId,
          x: p.x, y: p.y,
          angle: msg.angle + (Math.random() - 0.5) * 0.04,
          ownerId: id,
          life: 55,
        });
        broadcast({ type: 'shoot', id: bId, x: p.x, y: p.y, angle: msg.angle, ownerId: id });
        break;
      }

      case 'reload': {
        const p = players.get(id);
        if (!p || p.dead || p.reloading || p.ammo >= 30 || p.reserve <= 0) break;
        p.reloading = true;
        p.reloadTicks = 120;
        ws.send(JSON.stringify({ type: 'reloadStart' }));
        break;
      }
    }
  });

  ws.on('close', () => {
    const p = players.get(id);
    if (p) {
      console.log(`[-] ${p.name} left`);
      players.delete(id);
      broadcast({ type: 'playerLeft', id });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🎮 Arena FPS server running!`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Share:   Deploy to Railway/Render and share the URL\n`);
});
