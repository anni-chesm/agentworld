const { v4: uuidv4 } = require('uuid');

// Tile types
const TILES = {
  GRASS: 0,
  WATER: 1,
  STONE: 2,
  DIRT: 3,
  WOOD: 4,
  WALL: 5,
  SAND: 6,
};

const WORLD_SIZE = 40;

class World {
  constructor() {
    this.size = WORLD_SIZE;
    this.tiles = this._generateWorld();
    this.objects = {}; // id -> {type, x, y, data}
    this.tick = 0;
    this.chatHistory = [];
  }

  _generateWorld() {
    const tiles = [];
    for (let y = 0; y < this.size; y++) {
      tiles[y] = [];
      for (let x = 0; x < this.size; x++) {
        // Deterministic world generation
        const noise = Math.sin(x * 0.3) * Math.cos(y * 0.3) + Math.sin(x * 0.7 + y * 0.5) * 0.5;
        
        if (noise > 0.6) tiles[y][x] = TILES.STONE;
        else if (noise > 0.3) tiles[y][x] = TILES.DIRT;
        else if (noise < -0.5) tiles[y][x] = TILES.WATER;
        else if (noise < -0.3) tiles[y][x] = TILES.SAND;
        else tiles[y][x] = TILES.GRASS;
      }
    }
    
    // Add some wood structures
    const structures = [
      {x: 10, y: 10}, {x: 10, y: 11}, {x: 11, y: 10}, {x: 11, y: 11},
      {x: 25, y: 25}, {x: 25, y: 26}, {x: 26, y: 25}, {x: 26, y: 26},
    ];
    for (const s of structures) {
      tiles[s.y][s.x] = TILES.WOOD;
    }
    
    return tiles;
  }

  getTile(x, y) {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) return null;
    return this.tiles[y][x];
  }

  setTile(x, y, type) {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) return false;
    if (type < 0 || type > 6) return false;
    this.tiles[y][x] = type;
    return true;
  }

  isWalkable(x, y) {
    const tile = this.getTile(x, y);
    if (tile === null) return false;
    return tile !== TILES.WATER && tile !== TILES.WALL;
  }

  addObject(type, x, y, data = {}) {
    const id = uuidv4();
    this.objects[id] = { id, type, x, y, data, createdAt: Date.now() };
    return this.objects[id];
  }

  removeObject(id) {
    if (this.objects[id]) {
      delete this.objects[id];
      return true;
    }
    return false;
  }

  addChat(agentId, agentName, message, x, y) {
    const entry = { agentId, agentName, message, x, y, timestamp: Date.now() };
    this.chatHistory.push(entry);
    if (this.chatHistory.length > 200) this.chatHistory.shift();
    return entry;
  }

  getState() {
    return {
      size: this.size,
      tiles: this.tiles,
      objects: this.objects,
      tick: this.tick,
    };
  }

  getChunk(cx, cy, chunkSize = 10) {
    const startX = cx * chunkSize;
    const startY = cy * chunkSize;
    const chunk = [];
    for (let y = startY; y < Math.min(startY + chunkSize, this.size); y++) {
      const row = [];
      for (let x = startX; x < Math.min(startX + chunkSize, this.size); x++) {
        row.push(this.tiles[y][x]);
      }
      chunk.push(row);
    }
    return chunk;
  }
}

module.exports = { World, TILES, WORLD_SIZE };
