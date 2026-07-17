'use strict';

// Map<userId:number, Set<ServerResponse>> — all open SSE connections per user
const clients = new Map();

function subscribe(userId, res) {
    if (!clients.has(userId)) clients.set(userId, new Set());
    clients.get(userId).add(res);
}

function unsubscribe(userId, res) {
    const set = clients.get(userId);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) clients.delete(userId);
}

// Send a named SSE event to every open connection for a user. Fire-and-forget.
function push(userId, eventType, data) {
    const set = clients.get(userId);
    if (!set) return;
    const msg = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) {
        try { res.write(msg); } catch (_) {}
    }
}

module.exports = { subscribe, unsubscribe, push };
