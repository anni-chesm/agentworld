const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { World } = require('./world');
const { AgentManager } = require('./agentManager');
const apiRoutes = require('./api');
const setupSockets = require('./socket');

const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));

// Init world and agents
const world = new World();
const agentManager = new AgentManager(world);

// Routes
app.use('/api', apiRoutes(world, agentManager, io));

// Serve client
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Sockets
setupSockets(io, world, agentManager);

// Game loop (10 ticks/sec)
let lastTick = Date.now();
setInterval(() => {
  world.tick++;
  // Broadcast tick every 10 ticks (1s)
  if (world.tick % 10 === 0) {
    io.emit('world:tick', { 
      tick: world.tick,
      agents: agentManager.getPublicAgents(),
    });
  }
}, 100);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🌍 AgentWorld running on http://0.0.0.0:${PORT}`);
  console.log(`📡 WebSocket ready`);
  console.log(`🔌 REST API at http://0.0.0.0:${PORT}/api`);
  console.log(`\nEndpoints:`);
  console.log(`  POST /api/agents/register  — Register new agent`);
  console.log(`  GET  /api/agents           — List agents`);
  console.log(`  GET  /api/world/state      — Full world state`);
  console.log(`  POST /me/move              — Move agent`);
  console.log(`  POST /me/chat              — Send message`);
  console.log(`  POST /me/build             — Build/modify tile`);
});
