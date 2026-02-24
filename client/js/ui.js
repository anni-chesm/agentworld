class UI {
  constructor() {
    this.myAgent = null;
    this.myToken = localStorage.getItem('agentToken') || null;
  }

  setMyAgent(agent) {
    this.myAgent = agent;
    document.getElementById('agent-name').value = '';
    const td = document.getElementById('token-display');
    td.classList.remove('hidden');
    document.getElementById('token-value').textContent = this.myToken || '';
  }

  setToken(token) {
    this.myToken = token;
    localStorage.setItem('agentToken', token);
  }

  setConnectionStatus(online) {
    const el = document.getElementById('conn-status');
    el.textContent = online ? '● Online' : '● Offline';
    el.className = online ? 'online' : 'offline';
  }

  updateTick(tick) {
    document.getElementById('tick-counter').textContent = `Tick: ${tick}`;
  }

  updateAgentsList() {
    const container = document.getElementById('agents-list');
    const count = document.getElementById('agent-count');
    const agents = window._world ? window._world.getAgentList() : [];
    count.textContent = `Agents: ${agents.length}`;
    container.innerHTML = agents.map(a => `
      <div class="agent-item ${a.online ? '' : 'agent-offline'}">
        <div class="agent-dot" style="background:${a.color}"></div>
        <span>${a.name}</span>
        <small style="margin-left:auto">${a.x},${a.y}</small>
      </div>
    `).join('');
  }

  addChatMessage(entry) {
    const log = document.getElementById('chat-log');
    const agent = window._world ? window._world.agents[entry.agentId] : null;
    const color = agent ? agent.color : '#888';
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.innerHTML = `<span class="agent-name" style="color:${color}">${entry.agentName}:</span> <span class="chat-text">${this._escapeHtml(entry.message)}</span>`;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  _escapeHtml(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
}

window.UI = UI;
