const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = pathname === '/' ? 'index.html' : path.basename(pathname);
  const full = path.join(ROOT, file);
  if (file !== 'index.html' || !fs.existsSync(full)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  fs.createReadStream(full).pipe(res);
});
const wss = new WebSocketServer({ server });
const players = new Map();
const id = () => Math.random().toString(36).slice(2, 10);
function broadcast() {
  const data = JSON.stringify({ type: 'players', players: [...players.values()] });
  for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(data);
}
wss.on('connection', socket => {
  const playerId = id();
  socket.send(JSON.stringify({ type: 'welcome', id: playerId }));
  socket.on('message', raw => {
    if (raw.length > 2048) return;
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || !['join', 'pos'].includes(msg.type)) return;
    const old = players.get(playerId) || { id: playerId };
    const num = v => Number.isFinite(Number(v)) ? Math.max(-100000, Math.min(100000, Number(v))) : 0;
    players.set(playerId, {
      id: playerId,
      map: Math.max(0, Math.min(2, Math.floor(num(msg.map ?? old.map)))),
      name: 'Jogador', x: num(msg.x ?? old.x), y: num(msg.y ?? old.y), z: num(msg.z ?? old.z),
      yaw: num(msg.yaw ?? old.yaw), color: Math.max(0, Math.min(4, Math.floor(num(msg.color ?? old.color))))
    });
    broadcast();
  });
  socket.on('close', () => { players.delete(playerId); broadcast(); });
  socket.on('error', () => { players.delete(playerId); broadcast(); });
});
server.listen(PORT, '0.0.0.0', () => console.log(`Pipa Master League online na porta ${PORT}`));
