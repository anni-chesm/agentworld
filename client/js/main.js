(function() {
  const world = new WorldState();
  const ui = new UI();
  const canvas = document.getElementById('world-canvas');
  const renderer = new IsoRenderer(canvas);
  const wsClient = new WorldSocket(world, renderer, ui);

  window._world = world;
  window._renderer = renderer;
  window._ui = ui;
  window._ws = wsClient;

  // Connect
  wsClient.connect();

  // Render loop
  function loop() {
    renderer.render(world, ui.myAgent ? ui.myAgent.id : null);
    requestAnimationFrame(loop);
  }
  loop();

  // Register
  document.getElementById('register-btn').addEventListener('click', async () => {
    const name = document.getElementById('agent-name').value.trim();
    const color = document.getElementById('agent-color').value;
    if (!name || name.length < 2) { alert('Name must be at least 2 chars'); return; }
    const res = await fetch('/api/agents/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, color })
    });
    const data = await res.json();
    if (data.token) {
      ui.setToken(data.token);
      ui.setMyAgent(data.agent);
      document.getElementById('token-value').textContent = data.token;
      wsClient.auth(data.token);
      if (renderer && data.agent) renderer.centerOn(data.agent.x, data.agent.y);
    }
  });

  // Copy token
  document.getElementById('copy-token').addEventListener('click', () => {
    navigator.clipboard.writeText(ui.myToken || '');
  });

  // D-pad
  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.dir;
      if (!dir || !ui.myToken) return;
      wsClient.move(dir, ui.myToken);
    });
  });

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (document.activeElement.tagName === 'INPUT') return;
    const map = {
      'ArrowUp':'north','ArrowDown':'south','ArrowLeft':'west','ArrowRight':'east',
      'w':'north','s':'south','a':'west','d':'east',
      'q':'nw','e':'ne','z':'sw','c':'se'
    };
    const dir = map[e.key];
    if (dir && ui.myToken) {
      e.preventDefault();
      wsClient.move(dir, ui.myToken);
    }
  });

  // Chat
  function sendChat() {
    const inp = document.getElementById('chat-input');
    const msg = inp.value.trim();
    if (!msg || !ui.myToken) return;
    wsClient.chat(msg, ui.myToken);
    inp.value = '';
  }
  document.getElementById('chat-send').addEventListener('click', sendChat);
  document.getElementById('chat-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') sendChat();
  });

  // Tile selector
  let selectedTileType = 0;
  document.querySelectorAll('.tile-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tile-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTileType = parseInt(btn.dataset.tile);
    });
  });

  // Canvas pan + click
  let isPanning = false, lastMX = 0, lastMY = 0, hasPanned = false;

  canvas.addEventListener('mousedown', e => {
    isPanning = true; hasPanned = false;
    lastMX = e.clientX; lastMY = e.clientY;
  });
  canvas.addEventListener('mousemove', e => {
    if (isPanning) {
      const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
      renderer.pan(dx, dy);
      lastMX = e.clientX; lastMY = e.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 3) hasPanned = true;
    }
    const rect = canvas.getBoundingClientRect();
    const wx = e.clientX - rect.left, wy = e.clientY - rect.top;
    renderer.hoveredTile = renderer.toWorld(wx, wy);
  });
  canvas.addEventListener('mouseup', e => {
    if (!hasPanned && ui.myToken) {
      const rect = canvas.getBoundingClientRect();
      const wx = e.clientX - rect.left, wy = e.clientY - rect.top;
      const tile = renderer.toWorld(wx, wy);
      wsClient.build(tile.x, tile.y, selectedTileType, ui.myToken);
    }
    isPanning = false;
  });
  canvas.addEventListener('mouseleave', () => { isPanning = false; });

  // Zoom
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    renderer.zoom(e.deltaY < 0 ? 1.1 : 0.9);
  }, { passive: false });

  document.getElementById('zoom-in').addEventListener('click', () => renderer.zoom(1.2));
  document.getElementById('zoom-out').addEventListener('click', () => renderer.zoom(0.8));
  document.getElementById('center-view').addEventListener('click', () => {
    if (ui.myAgent) renderer.centerOn(ui.myAgent.x, ui.myAgent.y);
    else { renderer.offsetX = canvas.width/2; renderer.offsetY = 80; }
  });
})();
