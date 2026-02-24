class IsoRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tileW = 64;
    this.tileH = 32;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.selectedTile = { x: -1, y: -1 };
    this.hoveredTile = { x: -1, y: -1 };
    this.chatBubbles = {};
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    const parent = this.canvas.parentElement;
    this.canvas.width = parent.clientWidth;
    this.canvas.height = parent.clientHeight;
    if (!this.initialized) {
      this.offsetX = this.canvas.width / 2;
      this.offsetY = 80;
      this.initialized = true;
    }
  }

  // Iso world -> screen
  toScreen(x, y) {
    return {
      sx: this.offsetX + (x - y) * (this.tileW / 2) * this.scale,
      sy: this.offsetY + (x + y) * (this.tileH / 2) * this.scale,
    };
  }

  // Screen -> iso world
  toWorld(sx, sy) {
    const rx = (sx - this.offsetX) / this.scale;
    const ry = (sy - this.offsetY) / this.scale;
    const x = (rx / (this.tileW / 2) + ry / (this.tileH / 2)) / 2;
    const y = (ry / (this.tileH / 2) - rx / (this.tileW / 2)) / 2;
    return { x: Math.floor(x), y: Math.floor(y) };
  }

  getTileColor(type) {
    switch(type) {
      case 0: return { top: '#3a7d44', side: '#2d5f35', highlight: '#4a9d54' }; // grass
      case 1: return { top: '#1a5c8a', side: '#0d3d5c', highlight: '#2476aa' }; // water
      case 2: return { top: '#6b7280', side: '#4b5563', highlight: '#9ca3af' }; // stone
      case 3: return { top: '#8b5e3c', side: '#6b4426', highlight: '#a97c50' }; // dirt
      case 4: return { top: '#a0522d', side: '#7a3a1e', highlight: '#c06030' }; // wood
      case 5: return { top: '#374151', side: '#1f2937', highlight: '#6b7280' }; // wall
      case 6: return { top: '#d4b483', side: '#b8945f', highlight: '#e8c88d' }; // sand
      default: return { top: '#111', side: '#000', highlight: '#222' };
    }
  }

  drawTile(x, y, type, hovered = false, selected = false) {
    const { sx, sy } = this.toScreen(x, y);
    const ctx = this.ctx;
    const tw = this.tileW * this.scale;
    const th = this.tileH * this.scale;
    const depth = (type === 5 ? 24 : type === 1 ? 4 : 12) * this.scale; // walls taller
    
    const c = this.getTileColor(type);
    
    // Top face
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + tw/2, sy + th/2);
    ctx.lineTo(sx, sy + th);
    ctx.lineTo(sx - tw/2, sy + th/2);
    ctx.closePath();
    ctx.fillStyle = hovered ? c.highlight : (selected ? '#ffffff44' : c.top);
    ctx.fill();
    ctx.strokeStyle = '#00000033';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Right face
    ctx.beginPath();
    ctx.moveTo(sx + tw/2, sy + th/2);
    ctx.lineTo(sx + tw/2, sy + th/2 + depth);
    ctx.lineTo(sx, sy + th + depth);
    ctx.lineTo(sx, sy + th);
    ctx.closePath();
    ctx.fillStyle = c.side;
    ctx.fill();
    ctx.strokeStyle = '#00000044';
    ctx.stroke();

    // Left face
    ctx.beginPath();
    ctx.moveTo(sx - tw/2, sy + th/2);
    ctx.lineTo(sx - tw/2, sy + th/2 + depth);
    ctx.lineTo(sx, sy + th + depth);
    ctx.lineTo(sx, sy + th);
    ctx.closePath();
    const shade = this.shadeColor(c.side, -20);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = '#00000044';
    ctx.stroke();

    // Water shimmer
    if (type === 1) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + tw/2, sy + th/2);
      ctx.lineTo(sx, sy + th);
      ctx.lineTo(sx - tw/2, sy + th/2);
      ctx.closePath();
      ctx.fillStyle = `rgba(100, 200, 255, ${0.15 + Math.sin(Date.now()/500 + x*0.5 + y*0.3) * 0.08})`;
      ctx.fill();
    }
  }

  shadeColor(hex, pct) {
    const n = parseInt(hex.replace('#',''), 16);
    const r = Math.max(0, Math.min(255, (n>>16) + pct));
    const g = Math.max(0, Math.min(255, ((n>>8)&0xff) + pct));
    const b = Math.max(0, Math.min(255, (n&0xff) + pct));
    return `rgb(${r},${g},${b})`;
  }

  drawAgent(agent, isMe = false) {
    const { sx, sy } = this.toScreen(agent.x, agent.y);
    const ctx = this.ctx;
    const s = this.scale;
    const th = this.tileH * s;
    const tw = this.tileW * s;
    
    // Agent body (isometric character)
    const cx = sx;
    const cy = sy + th * 0.5;
    const r = 10 * s;
    
    // Shadow
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.5, r * 0.8, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fill();
    
    // Body
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.5, r, 0, Math.PI * 2);
    ctx.fillStyle = agent.color || '#00ff88';
    ctx.fill();
    ctx.strokeStyle = isMe ? '#ffffff' : '#00000066';
    ctx.lineWidth = isMe ? 2 * s : 1 * s;
    ctx.stroke();
    
    // Eyes
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(cx - 3*s, cy - r * 0.5 - 2*s, 2*s, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 3*s, cy - r * 0.5 - 2*s, 2*s, 0, Math.PI*2); ctx.fill();
    
    // Online indicator
    if (agent.online) {
      ctx.beginPath();
      ctx.arc(cx + r * 0.7, cy - r * 1.2, 3*s, 0, Math.PI*2);
      ctx.fillStyle = '#00ff88';
      ctx.fill();
    }
    
    // Name
    ctx.font = `bold ${10 * s}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(agent.name, cx + 1, cy - r * 1.8 + 1);
    ctx.fillStyle = isMe ? '#ffffff' : (agent.color || '#00ff88');
    ctx.fillText(agent.name, cx, cy - r * 1.8);
    
    // Chat bubble
    if (this.chatBubbles[agent.id]) {
      const bubble = this.chatBubbles[agent.id];
      if (Date.now() - bubble.time < 4000) {
        const bx = cx, by = cy - r * 2.5;
        const text = bubble.message.length > 30 ? bubble.message.substring(0, 27) + '...' : bubble.message;
        const metrics = ctx.measureText(text);
        const bw = metrics.width + 12 * s, bh = 18 * s;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.beginPath();
        ctx.roundRect(bx - bw/2, by - bh, bw, bh, 4*s);
        ctx.fill();
        ctx.strokeStyle = agent.color || '#00ff88';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `${9 * s}px monospace`;
        ctx.fillText(text, bx, by - 5*s);
      } else {
        delete this.chatBubbles[agent.id];
      }
    }
  }

  showChatBubble(agentId, message) {
    this.chatBubbles[agentId] = { message, time: Date.now() };
  }

  render(world, myAgentId = null) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    if (!world.tiles || world.tiles.length === 0) return;
    
    // Draw tiles (back to front for iso depth)
    for (let y = 0; y < world.size; y++) {
      for (let x = 0; x < world.size; x++) {
        const tile = world.getTile(x, y);
        if (tile === null) continue;
        const hovered = this.hoveredTile.x === x && this.hoveredTile.y === y;
        this.drawTile(x, y, tile, hovered);
      }
    }
    
    // Draw agents (on top of tiles)
    const agents = world.getAgentList();
    // Sort by y+x for iso depth
    agents.sort((a, b) => (a.x + a.y) - (b.x + b.y));
    for (const agent of agents) {
      this.drawAgent(agent, agent.id === myAgentId);
    }
  }

  zoom(factor) {
    this.scale = Math.max(0.3, Math.min(2.5, this.scale * factor));
  }

  pan(dx, dy) {
    this.offsetX += dx;
    this.offsetY += dy;
  }

  centerOn(x, y) {
    const { sx, sy } = this.toScreen(x, y);
    this.offsetX += this.canvas.width / 2 - sx;
    this.offsetY += this.canvas.height / 2 - sy;
  }
}

window.IsoRenderer = IsoRenderer;
