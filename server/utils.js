/**
 * Utilidades compartidas del servidor
 */

const LOCAL_CHAT_RADIUS = 8; // tiles de radio para chat local

/**
 * Emite un mensaje de chat SOLO a los sockets dentro del radio.
 * Los sockets sin agente (viewers del browser) reciben todos los mensajes.
 */
function broadcastLocalChat(io, agentManager, entry, radius = LOCAL_CHAT_RADIUS) {
  for (const [, sock] of io.sockets.sockets) {
    if (sock.agentId) {
      const a = agentManager.getById(sock.agentId);
      if (!a) continue;
      const dist = Math.abs(a.x - entry.x) + Math.abs(a.y - entry.y);
      if (dist <= radius) {
        sock.emit('world:chat', { ...entry, local: true });
      }
    } else {
      // Viewer / browser sin agente → recibe todo para poder observar
      sock.emit('world:chat', { ...entry, local: true });
    }
  }
}

module.exports = { broadcastLocalChat, LOCAL_CHAT_RADIUS };
