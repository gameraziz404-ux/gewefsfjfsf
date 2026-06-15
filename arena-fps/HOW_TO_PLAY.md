# ⚔ Arena FPS — How to Host & Play with Friends

## What's in the box
- `src/server.js` — Node.js WebSocket game server (authoritative, handles all game logic)
- `public/index.html` — Full raycaster FPS game client (works in any browser, mobile-friendly)
- `package.json` — Dependencies (Express + WebSocket + UUID)

---

## 🚀 Option 1: Deploy FREE to Railway (recommended, 5 minutes)

### Step 1 — Create a GitHub repo
1. Go to https://github.com and sign in (free account)
2. Click "New repository", name it `arena-fps`, click "Create"
3. Upload the entire `arena-fps` folder to that repo

### Step 2 — Deploy on Railway
1. Go to https://railway.app and sign up with GitHub (free)
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your `arena-fps` repo
4. Railway auto-detects Node.js, click "Deploy"
5. Wait ~2 minutes for it to build
6. Click "Generate Domain" under Settings → Networking
7. You'll get a URL like: `https://arena-fps-production.up.railway.app`

### Step 3 — Share with friends!
Send that URL to your friends. Everyone opens it in their browser.
Works on mobile and desktop. No download needed!

---

## 🌐 Option 2: Deploy to Render (also free)

1. Go to https://render.com and sign up
2. Click "New +" → "Web Service"
3. Connect your GitHub repo
4. Set:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Click "Create Web Service"
6. Get your `.onrender.com` URL and share it

---

## 💻 Option 3: Play locally (same WiFi)

### Install & run:
```bash
# Unzip the arena-fps folder, then:
cd arena-fps
npm install
npm start
```

### Play on local network:
1. Find your computer's local IP:
   - Windows: `ipconfig` in Command Prompt → look for IPv4 (e.g. 192.168.1.5)
   - Mac/Linux: `ifconfig` → look for `inet` (e.g. 192.168.1.5)
2. Your friends on the same WiFi open: `http://192.168.1.5:3000`
3. You open: `http://localhost:3000`

---

## 🎮 Controls

### Mobile
| Control | Action |
|---------|--------|
| Left joystick | Move forward/backward/strafe |
| Drag right side of screen | Look/aim |
| 🔫 button (bottom right) | Shoot (hold to auto-fire) |
| ↺ button | Reload |

### Desktop
| Key/Mouse | Action |
|-----------|--------|
| W / ↑ | Move forward |
| S / ↓ | Move backward |
| A | Rotate left |
| D | Rotate right |
| ← → | Strafe left/right |
| Mouse drag | Aim (click canvas first to lock mouse) |
| Left click | Shoot |
| R | Reload |
| TAB (hold) | Show scoreboard |

---

## 🛠 Features
- Real-time multiplayer via WebSockets
- 3D raycaster rendering (Wolfenstein/DOOM style)
- 13×13 arena map with cover
- Health bar, ammo counter, minimap
- Kill feed & scoreboard
- Mobile touch controls (joystick + look drag + fire button)
- Auto-respawn after 3 seconds
- Server-side hit detection

---

## 🔧 Customization (edit `src/server.js`)

```js
const BULLET_DAMAGE = 22;    // Lower = more tanky
const RESPAWN_TICKS = 150;   // 150 ticks = 3 seconds
const PLAYER_SPEED = 3.2;    // Movement speed
const MAX_HP = 100;          // Starting health
```

Edit the `MAP` array to create your own level (1 = wall, 0 = open).
