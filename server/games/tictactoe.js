const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];

function checkWinner(board) {
  for (const [a,b,c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return board.every(Boolean) ? 'draw' : null;
}

export default {
  id: 'tictactoe',
  name: 'Caro 3x3',
  description: 'Đi 3 quân thẳng hàng để thắng',
  minPlayers: 2,
  maxPlayers: 2,

  createState: () => ({
    board: Array(9).fill(null),
    turn: 'X'
  }),

  onStart(room) {
    const ids = Array.from(room.players.keys());
    room.players.get(ids[0]).symbol = 'X';
    room.players.get(ids[1]).symbol = 'O';
  },

  onAction({ room, playerId, action, payload }) {
    if (action !== 'move') return { error: 'Hành động không hợp lệ' };

    const player = room.players.get(playerId);
    if (player.symbol !== room.state.turn)
      return { error: 'Chưa tới lượt bạn' };

    const cell = payload?.cell;
    if (typeof cell !== 'number' || cell < 0 || cell > 8)
      return { error: 'Ô không hợp lệ' };
    if (room.state.board[cell])
      return { error: 'Ô đã có quân' };

    room.state.board[cell] = player.symbol;
    const result = checkWinner(room.state.board);

    if (result) {
      return { winner: result === 'draw' ? 'draw' : playerId };
    }
    room.state.turn = player.symbol === 'X' ? 'O' : 'X';
    return {};
  }
};