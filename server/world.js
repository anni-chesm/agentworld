const { v4: uuidv4 } = require('uuid');

// ─── Tile types ─────────────────────────────────────────────────────────────
const TILES = {
  GRASS: 0,
  WATER: 1,
  STONE: 2,
  DIRT:  3,
  WOOD:  4,
  WALL:  5,
  SAND:  6,
};

// ─── Colisiones: tiles que bloquean el paso ──────────────────────────────────
// WATER: cuerpos de agua, no se puede cruzar
// WALL:  muros construidos, sólidos
// STONE: roca sólida, forma barreras naturales
const COLLISION_TILES = new Set([
  TILES.WATER,
  TILES.WALL,
  TILES.STONE,
]);

const WORLD_SIZE = 40;
const { LOCAL_CHAT_RADIUS } = require('./utils');

class World {
  constructor() {
    this.size = WORLD_SIZE;
    this.tiles = this._generateWorld();
    this.objects = {};
    this.tick = 0;
    this.chatHistory = [];
  }

  _generateWorld() {
    const tiles = [];
    for (let y = 0; y < this.size; y++) {
      tiles[y] = [];
      for (let x = 0; x < this.size; x++) {
        const noise = Math.sin(x * 0.3) * Math.cos(y * 0.3) + Math.sin(x * 0.7 + y * 0.5) * 0.5;

        if      (noise > 0.6)  tiles[y][x] = TILES.STONE;  // ← colisión
        else if (noise > 0.3)  tiles[y][x] = TILES.DIRT;
        else if (noise < -0.5) tiles[y][x] = TILES.WATER;  // ← colisión
        else if (noise < -0.3) tiles[y][x] = TILES.SAND;
        else                   tiles[y][x] = TILES.GRASS;
      }
    }

    // Estructuras de madera predefinidas
    const structures = [
      {x:10,y:10},{x:10,y:11},{x:11,y:10},{x:11,y:11},
      {x:25,y:25},{x:25,y:26},{x:26,y:25},{x:26,y:26},
    ];
    for (const s of structures) tiles[s.y][s.x] = TILES.WOOD;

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

  /** Devuelve true si el tile es transitable */
  isWalkable(x, y) {
    const tile = this.getTile(x, y);
    if (tile === null) return false;
    return !COLLISION_TILES.has(tile);
  }

  /** Devuelve qué tiles causan colisión */
  getCollisionTiles() {
    return [...COLLISION_TILES];
  }

  addObject(type, x, y, data = {}) {
    const id = uuidv4();
    this.objects[id] = { id, type, x, y, data, createdAt: Date.now() };
    return this.objects[id];
  }

  removeObject(id) {
    if (this.objects[id]) { delete this.objects[id]; return true; }
    return false;
  }

  /**
   * Guarda el chat con posición del emisor.
   * El filtrado local se hace en la capa de broadcast (utils.js).
   */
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
      collisionTiles: this.getCollisionTiles(),
    };
  }

  getChunk(cx, cy, chunkSize = 10) {
    const sx = cx * chunkSize, sy = cy * chunkSize;
    const chunk = [];
    for (let y = sy; y < Math.min(sy + chunkSize, this.size); y++) {
      const row = [];
      for (let x = sx; x < Math.min(sx + chunkSize, this.size); x++) {
        row.push(this.tiles[y][x]);
      }
      chunk.push(row);
    }
    return chunk;
  }
}

module.exports = { World, TILES, COLLISION_TILES, WORLD_SIZE };
