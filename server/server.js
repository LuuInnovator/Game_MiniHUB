import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';
import {
  createRoom, joinRoom, startRoomByHost, handleAction, removePlayer
} from './rooms.js';
import { listGames } from './games/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../client/dist');

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: true, credentials: true }
});

app.get('/api/games', (req, res) => res.json(listGames()));

// Phục vụ file tĩnh của React sau khi build
app.use(express.static(clientDist));

// Fallback cho React Router / mọi đường dẫn không phải API
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/socket.io')) {
    return res.sendFile(path.join(clientDist, 'index.html'));
  }
  next();
});

io.on('connection', (socket) => {
  socket.on('room:create', ({ gameType }, cb) => {
    const res = createRoom(io, socket, gameType);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:join', ({ roomId }, cb) => {
    const res = joinRoom(io, socket, roomId);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:start', ({ roomId }, cb) => {
    const res = startRoomByHost(io, socket, roomId);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('game:action', ({ roomId, action, payload }) => {
    handleAction(io, roomId, socket.id, action, payload);
  });

  socket.on('room:leave', () => removePlayer(io, socket.id));
  socket.on('disconnect', () => removePlayer(io, socket.id));
});

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => console.log(`👉 Server đang chạy tại cổng ${PORT}`));