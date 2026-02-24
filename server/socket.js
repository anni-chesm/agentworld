module.exports = function(io, world, agentManager) {
  io.on('connection', (socket) => {
    console.log(`[WS] Client connected: ${socket.id}`);
    
    // Send initial world state
    socket.emit('world:init', {
      ...world.getState(),
      agents: agentManager.getPublicAgents(),
      chat: world.chatHistory.slice(-50),
    });

    // Agent authenticate via socket
    socket.on('agent:auth', ({ token }) => {
      const agent = agentManager.getByToken(token);
      if (!agent) {
        socket.emit('error', { message: 'Invalid token' });
        return;
      }
      agentManager.setSocketId(agent.id, socket.id);
      socket.agentId = agent.id;
      socket.emit('agent:authenticated', { agent });
      io.emit('agent:online', { agentId: agent.id, online: true });
      console.log(`[WS] Agent authenticated: ${agent.name}`);
    });

    // Move via socket
    socket.on('agent:move', ({ direction, token }) => {
      const agent = agentManager.getByToken(token) || 
                    (socket.agentId ? agentManager.getById(socket.agentId) : null);
      if (!agent) return;
      
      const result = agentManager.move(agent.id, direction);
      if (result.ok) {
        io.emit('agent:move', { agentId: agent.id, x: result.x, y: result.y, direction });
      }
      socket.emit('agent:moveResult', result);
    });

    // MoveTo via socket
    socket.on('agent:moveto', ({ x, y, token }) => {
      const agent = agentManager.getByToken(token) || 
                    (socket.agentId ? agentManager.getById(socket.agentId) : null);
      if (!agent) return;
      
      const result = agentManager.moveTo(agent.id, x, y);
      if (result.ok) {
        io.emit('agent:move', { agentId: agent.id, x: result.x, y: result.y });
      }
      socket.emit('agent:moveResult', result);
    });

    // Chat via socket
    socket.on('agent:chat', ({ message, token }) => {
      const agent = agentManager.getByToken(token) || 
                    (socket.agentId ? agentManager.getById(socket.agentId) : null);
      if (!agent) return;
      
      const result = agentManager.chat(agent.id, message);
      if (result.ok) {
        io.emit('world:chat', result.entry);
      }
    });

    // Build via socket
    socket.on('agent:build', ({ x, y, tileType, token }) => {
      const agent = agentManager.getByToken(token) || 
                    (socket.agentId ? agentManager.getById(socket.agentId) : null);
      if (!agent) return;
      
      const result = agentManager.build(agent.id, x, y, tileType);
      if (result.ok) {
        io.emit('world:tile', { x, y, tileType, agentId: agent.id });
      }
      socket.emit('agent:buildResult', result);
    });

    socket.on('disconnect', () => {
      if (socket.agentId) {
        agentManager.setSocketId(socket.agentId, null);
        io.emit('agent:online', { agentId: socket.agentId, online: false });
      }
      console.log(`[WS] Client disconnected: ${socket.id}`);
    });
  });
};
