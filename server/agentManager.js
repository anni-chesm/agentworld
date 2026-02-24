const { v4: uuidv4 } = require('uuid');

const AGENT_COLORS = [
  '#00ff88', '#ff6b6b', '#4ecdc4', '#ffe66d', '#a8e6cf',
  '#ff8b94', '#b8b8ff', '#ffd93d', '#6bcb77', '#ff6e6c'
];

class AgentManager {
  constructor(world) {
    this.world = world;
    this.agents = {};
    this.tokens = {}; // token -> agentId
  }

  register(name, options = {}) {
    const id = uuidv4();
    const token = uuidv4();
    const color = options.color || AGENT_COLORS[Object.keys(this.agents).length % AGENT_COLORS.length];
    
    // Find spawn point
    let spawnX = 20, spawnY = 20;
    for (let tries = 0; tries < 100; tries++) {
      const tx = Math.floor(Math.random() * 35) + 2;
      const ty = Math.floor(Math.random() * 35) + 2;
      if (this.world.isWalkable(tx, ty) && !this._isOccupied(tx, ty)) {
        spawnX = tx; spawnY = ty;
        break;
      }
    }

    const agent = {
      id,
      name: name || `Agent_${id.substring(0, 6)}`,
      color,
      x: spawnX,
      y: spawnY,
      direction: 'south',
      health: 100,
      inventory: {},
      stats: { moves: 0, chats: 0, builds: 0, interactions: 0 },
      socketId: null,
      online: false,
      createdAt: Date.now(),
      lastSeen: Date.now(),
    };

    this.agents[id] = agent;
    this.tokens[token] = id;
    return { agent, token };
  }

  getByToken(token) {
    const id = this.tokens[token];
    return id ? this.agents[id] : null;
  }

  getById(id) {
    return this.agents[id] || null;
  }

  move(agentId, direction) {
    const agent = this.agents[agentId];
    if (!agent) return { ok: false, error: 'Agent not found' };

    const dirs = {
      north: { dx: 0, dy: -1 },
      south: { dx: 0, dy: 1 },
      east:  { dx: 1, dy: 0 },
      west:  { dx: -1, dy: 0 },
      ne:    { dx: 1, dy: -1 },
      nw:    { dx: -1, dy: -1 },
      se:    { dx: 1, dy: 1 },
      sw:    { dx: -1, dy: 1 },
    };

    const d = dirs[direction];
    if (!d) return { ok: false, error: 'Invalid direction' };

    const nx = agent.x + d.dx;
    const ny = agent.y + d.dy;

    if (!this.world.isWalkable(nx, ny)) {
      return { ok: false, error: 'Tile not walkable' };
    }
    if (this._isOccupied(nx, ny, agentId)) {
      return { ok: false, error: 'Tile occupied by another agent' };
    }

    agent.x = nx;
    agent.y = ny;
    agent.direction = direction;
    agent.stats.moves++;
    agent.lastSeen = Date.now();

    return { ok: true, x: nx, y: ny };
  }

  moveTo(agentId, x, y) {
    const agent = this.agents[agentId];
    if (!agent) return { ok: false, error: 'Agent not found' };

    const tx = Math.floor(x), ty = Math.floor(y);
    
    if (!this.world.isWalkable(tx, ty)) {
      return { ok: false, error: 'Tile not walkable' };
    }
    if (this._isOccupied(tx, ty, agentId)) {
      return { ok: false, error: 'Tile occupied by another agent' };
    }

    // Max distance per move: 3 tiles
    const dist = Math.abs(tx - agent.x) + Math.abs(ty - agent.y);
    if (dist > 3) return { ok: false, error: 'Too far (max 3 tiles per move)' };

    agent.x = tx;
    agent.y = ty;
    agent.stats.moves++;
    agent.lastSeen = Date.now();
    return { ok: true, x: tx, y: ty };
  }

  build(agentId, x, y, tileType) {
    const agent = this.agents[agentId];
    if (!agent) return { ok: false, error: 'Agent not found' };

    const dist = Math.abs(x - agent.x) + Math.abs(y - agent.y);
    if (dist > 2) return { ok: false, error: 'Too far to build (max 2 tiles)' };

    const ok = this.world.setTile(x, y, tileType);
    if (!ok) return { ok: false, error: 'Invalid tile or position' };

    agent.stats.builds++;
    agent.lastSeen = Date.now();
    return { ok: true, x, y, tileType };
  }

  chat(agentId, message) {
    const agent = this.agents[agentId];
    if (!agent) return { ok: false, error: 'Agent not found' };
    if (!message || message.length > 500) return { ok: false, error: 'Invalid message' };

    const entry = this.world.addChat(agentId, agent.name, message, agent.x, agent.y);
    agent.stats.chats++;
    agent.lastSeen = Date.now();
    return { ok: true, entry };
  }

  setSocketId(agentId, socketId) {
    if (this.agents[agentId]) {
      this.agents[agentId].socketId = socketId;
      this.agents[agentId].online = !!socketId;
    }
  }

  _isOccupied(x, y, excludeId = null) {
    return Object.values(this.agents).some(a => a.x === x && a.y === y && a.id !== excludeId);
  }

  getPublicAgents() {
    return Object.values(this.agents).map(a => ({
      id: a.id,
      name: a.name,
      color: a.color,
      x: a.x,
      y: a.y,
      direction: a.direction,
      health: a.health,
      online: a.online,
      stats: a.stats,
      lastSeen: a.lastSeen,
    }));
  }
}

module.exports = { AgentManager };
