const express = require('express');
const router = express.Router();
const { broadcastLocalChat } = require('./utils');

function requireToken(agentManager) {
  return (req, res, next) => {
    const token = req.headers['x-agent-token'] || req.query.token;
    if (!token) return res.status(401).json({ error: 'Missing agent token' });
    const agent = agentManager.getByToken(token);
    if (!agent) return res.status(403).json({ error: 'Invalid token' });
    req.agent = agent;
    next();
  };
}

module.exports = function(world, agentManager, io) {
  // ---- World ----
  router.get('/world', (req, res) => {
    res.json({
      size: world.size,
      tick: world.tick,
      agentCount: Object.keys(agentManager.agents).length,
    });
  });

  router.get('/world/tiles', (req, res) => {
    res.json({ tiles: world.tiles, size: world.size });
  });

  router.get('/world/state', (req, res) => {
    res.json({
      ...world.getState(),
      agents: agentManager.getPublicAgents(),
      chat: world.chatHistory.slice(-50),
    });
  });

  router.get('/world/chat', (req, res) => {
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    res.json({ messages: world.chatHistory.slice(-limit) });
  });

  // ---- Agent registration ----
  router.post('/agents/register', (req, res) => {
    const { name, color } = req.body;
    if (!name || name.length < 2 || name.length > 32) {
      return res.status(400).json({ error: 'Name must be 2-32 chars' });
    }
    const { agent, token } = agentManager.register(name, { color });
    io.emit('agent:join', { agent: agentManager.getPublicAgents().find(a => a.id === agent.id) });
    res.json({ agent, token, message: 'Keep your token safe! You need it for all actions.' });
  });

  router.get('/agents', (req, res) => {
    res.json({ agents: agentManager.getPublicAgents() });
  });

  router.get('/agents/:id', (req, res) => {
    const agent = agentManager.getById(req.params.id);
    if (!agent) return res.status(404).json({ error: 'Agent not found' });
    res.json(agentManager.getPublicAgents().find(a => a.id === agent.id));
  });

  // ---- Agent actions (require token) ----
  const auth = requireToken(agentManager);

  router.get('/me', auth, (req, res) => {
    res.json(req.agent);
  });

  router.post('/me/move', auth, (req, res) => {
    const { direction } = req.body;
    const result = agentManager.move(req.agent.id, direction);
    if (!result.ok) return res.status(400).json(result);
    
    io.emit('agent:move', { agentId: req.agent.id, x: result.x, y: result.y, direction });
    res.json(result);
  });

  router.post('/me/moveto', auth, (req, res) => {
    const { x, y } = req.body;
    const result = agentManager.moveTo(req.agent.id, x, y);
    if (!result.ok) return res.status(400).json(result);
    
    io.emit('agent:move', { agentId: req.agent.id, x: result.x, y: result.y });
    res.json(result);
  });

  router.post('/me/chat', auth, (req, res) => {
    const { message } = req.body;
    const result = agentManager.chat(req.agent.id, message);
    if (!result.ok) return res.status(400).json(result);

    // Chat local: solo llega a sockets dentro del radio
    broadcastLocalChat(io, agentManager, result.entry);
    res.json({ ...result, local: true });
  });

  router.post('/me/build', auth, (req, res) => {
    const { x, y, tileType } = req.body;
    const result = agentManager.build(req.agent.id, x, y, tileType);
    if (!result.ok) return res.status(400).json(result);
    
    io.emit('world:tile', { x, y, tileType, agentId: req.agent.id });
    res.json(result);
  });

  router.post('/me/look', auth, (req, res) => {
    const agent = req.agent;
    const radius = Math.min(parseInt(req.body.radius) || 5, 10);
    const nearby = [];
    
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tx = agent.x + dx, ty = agent.y + dy;
        const tile = world.getTile(tx, ty);
        if (tile !== null) {
          nearby.push({ x: tx, y: ty, tile });
        }
      }
    }
    
    const nearbyAgents = agentManager.getPublicAgents().filter(a => {
      return Math.abs(a.x - agent.x) <= radius && Math.abs(a.y - agent.y) <= radius && a.id !== agent.id;
    });

    res.json({ 
      x: agent.x, y: agent.y, 
      tiles: nearby, 
      agents: nearbyAgents,
      chatNearby: world.chatHistory.slice(-20).filter(c => 
        Math.abs(c.x - agent.x) <= radius && Math.abs(c.y - agent.y) <= radius
      )
    });
  });

  return router;
};
