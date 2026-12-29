import { getGame } from './games/index.js';

const rooms = new Map();

function publicPlayers(room) {
  return Array.from(room.players.entries()).map(([id, p]) => ({
    id,
    coins: p.coins ?? 0,
    symbol: p.symbol || null
  }));
}

export function createRoom(io, socket, gameType) {
  const game = getGame(gameType);
  if (!game) return { error: 'Game không tồn tại' };

  const roomId = Math.random().toString(36).slice(2, 8);
  const room = {
    id: roomId,
    gameType,
    hostId: socket.id,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    players: new Map([[socket.id, { score: 0, coins: 1000 }]]),
    status: 'waiting',
    state: game.createState(),
    winner: null,
    _hands: null
  };
  rooms.set(roomId, room);
  socket.join(roomId);
  io.to(roomId).emit('room:updated', {
    count: room.players.size,
    maxPlayers: room.maxPlayers,
    minPlayers: room.minPlayers,
    hostId: room.hostId,
    players: publicPlayers(room)
  });

  return { roomId, gameType, status: room.status };
}

export function joinRoom(io, socket, roomId) {
  const room = rooms.get(roomId);
  if (!room) return { error: 'Không tìm thấy phòng' };
  if (room.status !== 'waiting') return { error: 'Phòng đã bắt đầu hoặc kết thúc' };
  if (room.players.size >= room.maxPlayers) return { error: 'Phòng đã đầy' };

  room.players.set(socket.id, { score: 0, coins: 1000 });
  socket.join(roomId);
  io.to(roomId).emit('room:updated', {
    count: room.players.size,
    maxPlayers: room.maxPlayers,
    minPlayers: room.minPlayers,
    hostId: room.hostId,
    players: publicPlayers(room)
  });

  return { roomId, gameType: room.gameType, status: room.status };
}

export function startRoomByHost(io, socket, roomId) {
  const room = rooms.get(roomId);
  if (!room) return { error: 'Không tìm thấy phòng' };
  if (room.hostId !== socket.id) return { error: 'Chỉ chủ phòng được bắt đầu' };
  if (room.status !== 'waiting') return { error: 'Phòng đã bắt đầu' };
  if (room.players.size < room.minPlayers) {
    return { error: `Cần ít nhất ${room.minPlayers} người` };
  }

  const game = getGame(room.gameType);
  for (const p of room.players.values()) {
    if (p.coins == null || p.coins === 0) p.coins = 1000;
  }
  if (game.onStart) game.onStart({ io, room });

  room.status = 'playing';
  io.to(roomId).emit('game:started', {
    gameType: room.gameType,
    state: room.state,
    players: publicPlayers(room),
    hostId: room.hostId
  });
  return { ok: true };
}

export function handleAction(io, roomId, playerId, action, payload) {
  const room = rooms.get(roomId);
  if (!room || room.status !== 'playing') return;

  const game = getGame(room.gameType);
  const res = game.onAction({ io, room, playerId, action, payload });

  if (res?.error) {
    io.to(playerId).emit('game:error', res.error);
    return;
  }

  io.to(roomId).emit('game:state', {
    state: room.state,
    players: publicPlayers(room)
  });

  if (res?.winner) {
    room.status = 'finished';
    room.winner = res.winner;
    io.to(roomId).emit('game:result', { winner: res.winner });
  }
}

export function removePlayer(io, socketId) {
  for (const [roomId, room] of rooms.entries()) {
    if (room.players.has(socketId)) {
      room.players.delete(socketId);

      if (room.players.size === 0) {
        rooms.delete(roomId);
        continue;
      }

      if (room.hostId === socketId) {
        room.hostId = room.players.keys().next().value;
      }

      if (room.status === 'playing') {
        room.status = 'finished';
        io.to(roomId).emit('game:result', {
          winner: room.hostId,
          reason: 'opponent_left'
        });
      } else {
        io.to(roomId).emit('room:updated', {
          count: room.players.size,
          maxPlayers: room.maxPlayers,
          minPlayers: room.minPlayers,
          hostId: room.hostId,
          players: publicPlayers(room)
        });
      }
    }
  }
}