export default {
  id: 'reaction',
  name: 'Thử Thách Phản Xạ',
  description: 'Ai bấm nhanh hơn sẽ thắng!',
  minPlayers: 2,
  maxPlayers: 2,

  createState: () => ({ winner: null }),

  onAction({ room, playerId, action }) {
    if (action !== 'click') return { error: 'Hành động không hợp lệ' };
    if (room.state.winner) return { error: 'Đã có người thắng' };
    room.state.winner = playerId;
    return { winner: playerId };
  }
};