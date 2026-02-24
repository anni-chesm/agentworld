class WorldSocket {
  constructor(world, renderer, ui) {
    this.world = world;
    this.renderer = renderer;
    this.ui = ui;
    this.socket = null;
    this.connected = false;
  }

  connect() {
    this.socket = io();
    
    this.socket.on('connect', () => {
      this.connected = true;
      this.ui.setConnectionStatus(true);
      console.log('[WS] Connected');
      // Re-auth if we have a token
      const token = localStorage.getItem('agentToken');
      if (token) this.socket.emit('agent:auth', { token });
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      this.ui.setConnectionStatus(false);
    });

    this.socket.on('world:init', (data) => {
      this.world.init(data);
      this.ui.updateAgentsList();
      if (data.chat) data.chat.forEach(m => this.ui.addChatMessage(m));
    });

    this.socket.on('world:tick', (data) => {
      this.world.tick = data.tick;
      this.ui.updateTick(data.tick);
      if (data.agents) {
        data.agents.forEach(a => this.world.updateAgent(a));
        this.ui.updateAgentsList();
      }
    });

    this.socket.on('agent:join', ({ agent }) => {
      if (agent) this.world.updateAgent(agent);
      this.ui.updateAgentsList();
    });

    this.socket.on('agent:move', ({ agentId, x, y, direction }) => {
      this.world.moveAgent(agentId, x, y, direction);
    });

    this.socket.on('agent:online', ({ agentId, online }) => {
      if (this.world.agents[agentId]) this.world.agents[agentId].online = online;
      this.ui.updateAgentsList();
    });

    this.socket.on('agent:authenticated', ({ agent }) => {
      console.log('[WS] Authenticated as', agent.name);
      this.ui.setMyAgent(agent);
    });

    this.socket.on('world:tile', ({ x, y, tileType }) => {
      this.world.setTile(x, y, tileType);
    });

    this.socket.on('world:chat', (entry) => {
      this.world.addChat(entry);
      this.ui.addChatMessage(entry);
      if (this.renderer) this.renderer.showChatBubble(entry.agentId, entry.message);
    });

    this.socket.on('error', ({ message }) => {
      console.error('[WS Error]', message);
    });
  }

  send(event, data) {
    if (this.socket && this.connected) {
      this.socket.emit(event, data);
    }
  }

  auth(token) {
    this.send('agent:auth', { token });
  }

  move(direction, token) {
    this.send('agent:move', { direction, token });
  }

  chat(message, token) {
    this.send('agent:chat', { message, token });
  }

  build(x, y, tileType, token) {
    this.send('agent:build', { x, y, tileType, token });
  }
}

window.WorldSocket = WorldSocket;
