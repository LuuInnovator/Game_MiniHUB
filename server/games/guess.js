export default {
  id: 'guess',
  name: 'Đoán Số (1–100)',
  description: 'Thay phiên đoán số bí mật, ai đoán đúng trước thắng',
  minPlayers: 2,
  maxPlayers: 2,

  createState: () => ({
    secret: Math.floor(Math.random() * 100) + 1,
    turn: null,
    history: []
  }),

  onStart(room) {
    const ids = Array.from(room.players.keys());
    room.state.turn = ids[0];
  },

  onAction({ room, playerId, action, payload }) {
    if (action !== 'guess') return { error: 'Hành động không hợp lệ' };
    if (room.state.turn !== playerId)
      return { error: 'Chưa tới lượt bạn' };

    const n = Number(payload?.number);
    if (!Number.isInteger(n) || n < 1 || n > 100)
      return { error: 'Nhập số từ 1 đến 100' };

    let hint;
    if (n === room.state.secret) {
      room.state.history.push({ playerId, guess: n, hint: 'ĐÚNG!' });
      return { winner: playerId };
    } else if (n < room.state.secret) hint = 'Cao hơn';
    else hint = 'Thấp hơn';

    room.state.history.push({ playerId, guess: n, hint });

    const ids = Array.from(room.players.keys());
    room.state.turn = ids.find(id => id !== playerId);
    return {};
  }
};