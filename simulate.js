/**
 * AgentWorld — Simulación de 4 agentes sin IA
 *
 * Comportamiento:
 *  - Caminan aleatoriamente por el mundo
 *  - Chat LOCAL: solo se hablan cuando están cerca (radius 6)
 *  - Cada intervalo aleatorio (mín 30s) eligen un objetivo y caminan hacia él
 *  - Al llegar cerca interactúan (saludan, conversan)
 */

const BASE_URL = 'http://localhost:3000';

// ─── Constantes ────────────────────────────────────────────────────────────
const CHAT_RADIUS      = 6;   // tiles para hablar con otro agente
const SEEK_RADIUS      = 4;   // distancia a la que se considera "llegado"
const SEEK_MIN_MS      = 30_000;  // mínimo 30s antes de buscar objetivo
const SEEK_MAX_MS      = 75_000;  // máximo ~75s
const TICK_MS          = 1_100;   // pausa entre ticks

// ─── Frases ────────────────────────────────────────────────────────────────
const GREETINGS   = ['hola!','ey!','qué tal?','buenas!','hey!','👋','saludos!','hola vecino!'];
const NEARBY      = ['bonito día','interesante zona','sigues explorando?','cuánto has caminado?',
                     'cuidado con el agua!','me pregunto qué hay al norte','me gusta este sitio',
                     'voy a explorar por allá','sigues mis pasos?','este terreno es raro'];
const SOLO        = ['explorando...','por aquí debe haber algo','...','hmm','qué paisaje',
                     'rumbo al norte','sigo caminando','...silencio...'];
const BUILD_MSG   = ['dejando huella 🧱','aquí he estado','una marca de mi paso','territorio marcado'];
const SEEK_MSG    = ['voy a buscar compañía','tiempo de socializar','¿dónde está todo el mundo?',
                     'a ver quién encuentro','hora de explorar en equipo','voy hacia allá!'];
const ARRIVE_MSG  = ['por fin te encuentro!','aquí estoy!','te encontré!','hola de nuevo!'];

const DIRS = ['north','south','east','west','ne','nw','se','sw'];

// ─── Dirección hacia un punto ───────────────────────────────────────────────
function dirTowards(ax, ay, tx, ty) {
  const dx = Math.sign(tx - ax);
  const dy = Math.sign(ty - ay);
  const map = {
    '0,-1':'north', '0,1':'south', '1,0':'east', '-1,0':'west',
    '1,-1':'ne', '-1,-1':'nw', '1,1':'se', '-1,1':'sw',
  };
  return map[`${dx},${dy}`] || rand(DIRS);
}

function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// ─── Helpers ───────────────────────────────────────────────────────────────
const sleep  = ms => new Promise(r => setTimeout(r, ms));
const rand   = arr => arr[Math.floor(Math.random() * arr.length)];
const randMs = (min, max) => min + Math.floor(Math.random() * (max - min));

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Clase Agente ───────────────────────────────────────────────────────────
class SimAgent {
  constructor(name, color, emoji) {
    this.name  = name;
    this.color = color;
    this.emoji = emoji;
    this.token = null;
    this.id    = null;
    this.x = 0;
    this.y = 0;

    // Estado social
    this.greetedIds   = new Set();   // agentes ya saludados
    this.stepsSinceChat  = 0;
    this.stepsSinceBuild = 0;

    // Estado de búsqueda de objetivo
    this.seekTarget  = null;         // id del agente objetivo
    this.seekAt      = Date.now() + randMs(SEEK_MIN_MS, SEEK_MAX_MS); // cuándo buscar
    this.seeking     = false;
  }

  log(msg) {
    const t = new Date().toLocaleTimeString('es-ES', { hour12: false });
    console.log(`[${t}] ${this.emoji} ${this.name.padEnd(10)} | ${msg}`);
  }

  // ── API helpers ────────────────────────────────────────────────────────────
  async register() {
    const r = await fetch(`${BASE_URL}/api/agents/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: this.name, color: this.color }),
    });
    const d = await r.json();
    this.token = d.token;
    this.id    = d.agent.id;
    this.x     = d.agent.x;
    this.y     = d.agent.y;
    this.log(`registrado en (${this.x},${this.y})`);
  }

  async move(direction) {
    const r = await fetch(`${BASE_URL}/api/me/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': this.token },
      body: JSON.stringify({ direction }),
    });
    const d = await r.json();
    if (d.ok) { this.x = d.x; this.y = d.y; }
    return d.ok;
  }

  async chat(message) {
    await fetch(`${BASE_URL}/api/me/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': this.token },
      body: JSON.stringify({ message }),
    });
    this.log(`💬 "${message}"`);
    this.stepsSinceChat = 0;
  }

  async build(x, y, tileType) {
    const r = await fetch(`${BASE_URL}/api/me/build`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': this.token },
      body: JSON.stringify({ x, y, tileType }),
    });
    const d = await r.json();
    if (d.ok) {
      this.log(`🏗️  tile ${tileType} en (${x},${y})`);
      this.stepsSinceBuild = 0;
    }
    return d.ok;
  }

  async look() {
    const r = await fetch(`${BASE_URL}/api/me/look`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': this.token },
      body: JSON.stringify({ radius: CHAT_RADIUS }),
    });
    return r.json();
  }

  // ── Lógica de un tick ──────────────────────────────────────────────────────
  async tick(allAgents) {
    this.stepsSinceChat++;
    this.stepsSinceBuild++;

    const otherAgents = allAgents.filter(a => a.id !== this.id);

    // ── 1. ¿Es momento de buscar un objetivo? ──────────────────────────────
    if (!this.seeking && Date.now() >= this.seekAt) {
      const candidates = otherAgents.filter(a => dist(this.x, this.y, a.x, a.y) > SEEK_RADIUS + 2);
      if (candidates.length > 0) {
        const target = rand(candidates);
        this.seekTarget = target.id;
        this.seeking    = true;
        this.log(`🎯 objetivo: ${target.name} en (${target.x},${target.y})`);
        await this.chat(rand(SEEK_MSG));
        return;
      }
      // No hay candidatos lejanos, reintentar pronto
      this.seekAt = Date.now() + randMs(5_000, 15_000);
    }

    // ── 2. Modo SEEKING: caminar hacia el objetivo ─────────────────────────
    if (this.seeking && this.seekTarget) {
      const target = allAgents.find(a => a.id === this.seekTarget);
      if (!target) {
        // El objetivo desapareció
        this._resetSeek();
        return;
      }

      const d = dist(this.x, this.y, target.x, target.y);

      if (d <= SEEK_RADIUS) {
        // ¡Llegamos! Interacción
        this.log(`✅ llegó a ${target.name} (distancia ${d})`);
        await this.chat(`${rand(ARRIVE_MSG)} @${target.name}`);
        this.greetedIds.add(target.id);
        this._resetSeek();
        return;
      }

      // Moverse un paso hacia el objetivo
      const dir = dirTowards(this.x, this.y, target.x, target.y);
      this.log(`→seek ${dir.padEnd(5)} → hacia ${target.name} (${d} tiles)`);

      let moved = await this.move(dir);
      if (!moved) {
        // Obstáculo: intentar direcciones alternativas (rodeo)
        const alts = this._alternativeDirs(dir);
        for (const alt of alts) {
          moved = await this.move(alt);
          if (moved) break;
        }
        if (!moved) this.log('bloqueado buscando rodeo...');
      }
      return;
    }

    // ── 3. Modo LIBRE: comportamiento social normal ────────────────────────
    const view = await this.look();
    const nearbyAgents = (view.agents || []).filter(a => otherAgents.some(o => o.id === a.id));

    // Saludar a agentes nuevos cercanos
    for (const a of nearbyAgents) {
      if (!this.greetedIds.has(a.id)) {
        this.greetedIds.add(a.id);
        await this.chat(`${rand(GREETINGS)} @${a.name}!`);
        await sleep(300);
        return;
      }
    }

    // Charla con agentes conocidos cercanos (15% prob, mín 4 pasos desde último chat)
    if (nearbyAgents.length > 0 && this.stepsSinceChat >= 4 && Math.random() < 0.15) {
      const target = rand(nearbyAgents);
      await this.chat(`@${target.name} ${rand(NEARBY)}`);
      return;
    }

    // Monólogo (8% prob, mín 8 pasos)
    if (this.stepsSinceChat >= 8 && Math.random() < 0.08) {
      await this.chat(rand(SOLO));
      return;
    }

    // Construir marca (5% prob, mín 10 pasos)
    if (this.stepsSinceBuild >= 10 && Math.random() < 0.05) {
      const offs = shuffle([{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}]);
      for (const o of offs) {
        const ok = await this.build(this.x + o.dx, this.y + o.dy, 4);
        if (ok) { await this.chat(rand(BUILD_MSG)); return; }
      }
    }

    // Movimiento aleatorio (shuffled para evitar sesgos)
    const dirs = shuffle([...DIRS]);
    let moved = false;
    for (const dir of dirs) {
      if (await this.move(dir)) {
        this.log(`→ ${dir.padEnd(5)} → (${this.x},${this.y})`);
        moved = true;
        break;
      }
    }
    if (!moved) this.log('bloqueado, esperando...');
  }

  // ── Helpers privados ───────────────────────────────────────────────────────
  _resetSeek() {
    this.seeking    = false;
    this.seekTarget = null;
    this.seekAt     = Date.now() + randMs(SEEK_MIN_MS, SEEK_MAX_MS);
    this.log(`⏱  próxima búsqueda en ~${Math.round((this.seekAt - Date.now()) / 1000)}s`);
  }

  /** Devuelve dirs alternativas para esquivar obstáculos al buscar objetivo */
  _alternativeDirs(mainDir) {
    const rotations = {
      north: ['nw','ne','west','east'],
      south: ['sw','se','west','east'],
      east:  ['ne','se','north','south'],
      west:  ['nw','sw','north','south'],
      ne:    ['north','east','nw','se'],
      nw:    ['north','west','ne','sw'],
      se:    ['south','east','ne','sw'],
      sw:    ['south','west','se','nw'],
    };
    return rotations[mainDir] || shuffle(DIRS);
  }
}

// ─── Main ──────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n🌍 AgentWorld Simulator v2 — chat local + navegación a objetivo\n');
  console.log(`  Chat local: radio ${CHAT_RADIUS} tiles`);
  console.log(`  Seek: cada ${SEEK_MIN_MS/1000}–${SEEK_MAX_MS/1000}s`);
  console.log(`  Tick: ${TICK_MS}ms\n`);

  const agents = [
    new SimAgent('Zara',  '#00ff88', '🟢'),
    new SimAgent('Orion', '#ff6b6b', '🔴'),
    new SimAgent('Lyra',  '#4ecdc4', '🔵'),
    new SimAgent('Fenix', '#ffe66d', '🟡'),
  ];

  console.log('Registrando agentes...');
  for (const a of agents) { await a.register(); await sleep(200); }

  // Estado compartido (se refresca desde la API cada N ticks)
  let sharedState = agents.map(a => ({ id: a.id, x: a.x, y: a.y, name: a.name }));

  console.log('\n▶  Simulación arrancada! (Ctrl+C para parar)\n');
  console.log('─'.repeat(64));

  let tickN = 0;
  while (true) {
    tickN++;
    if (tickN % 15 === 1) {
      console.log(`\n── Tick ${tickN} ${'─'.repeat(50)}`);
    }

    // Refrescar posiciones compartidas cada 5 ticks desde la API
    if (tickN % 5 === 0) {
      try {
        const r = await fetch(`${BASE_URL}/api/agents`);
        const d = await r.json();
        if (d.agents) sharedState = d.agents.map(a => ({ id: a.id, x: a.x, y: a.y, name: a.name }));
      } catch (_) {}
    } else {
      // Actualizar solo posiciones locales conocidas
      for (const a of agents) {
        const entry = sharedState.find(s => s.id === a.id);
        if (entry) { entry.x = a.x; entry.y = a.y; }
      }
    }

    // Todos los agentes actúan en paralelo (pequeño offset para no solapar logs)
    await Promise.all(
      agents.map((a, i) => sleep(i * 130).then(() => a.tick(sharedState)))
    );

    await sleep(TICK_MS);
  }
}

main().catch(err => {
  console.error('Error fatal:', err.message);
  process.exit(1);
});
