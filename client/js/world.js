const TILES = { GRASS:0, WATER:1, STONE:2, DIRT:3, WOOD:4, WALL:5, SAND:6 };

class WorldState {
  constructor() {
    this.size = 40;
    this.tiles = [];
    this.agents = {};
    this.objects = {};
    this.tick = 0;
    this.chat = [];
  }

  init(data) {
    this.size = data.size;
    this.tiles = data.tiles;
    this.objects = data.objects || {};
    this.tick = data.tick || 0;
    if (data.agents) {
      this.agents = {};
      for (const a of data.agents) this.agents[a.id] = a;
    }
    if (data.chat) this.chat = data.chat;
  }

  updateAgent(agentData) {
    this.agents[agentData.id] = { ...(this.agents[agentData.id] || {}), ...agentData };
  }

  moveAgent(agentId, x, y, direction) {
    if (this.agents[agentId]) {
      this.agents[agentId].x = x;
      this.agents[agentId].y = y;
      if (direction) this.agents[agentId].direction = direction;
    }
  }

  setTile(x, y, type) {
    if (this.tiles[y]) this.tiles[y][x] = type;
  }

  addChat(entry) {
    this.chat.push(entry);
    if (this.chat.length > 200) this.chat.shift();
  }

  getTile(x, y) {
    if (!this.tiles[y]) return null;
    return this.tiles[y][x];
  }

  getAgentList() {
    return Object.values(this.agents);
  }
}

window.WorldState = WorldState;
window.TILES = TILES;
