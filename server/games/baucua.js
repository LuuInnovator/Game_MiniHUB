export const BAU_CUA_SYMBOLS = ['bau', 'cua', 'tom', 'ca', 'ga', 'huou'];

export default {
  id: 'baucua',
  name: 'Bầu Cua Tôm Cá',
  description: '2–10 người, đặt cửa rồi lắc 3 xúc xắc ăn xu',
  minPlayers: 2,
  maxPlayers: 10,

  createState: () => ({
    phase: 'betting', // betting | result
    round: 1,
    bets: {},         // { [playerId]: { bau: 100, ... } }
    ready: {},        // { [playerId]: true }
    dice: null,       // [0..5, 0..5, 0..5]
    payouts: null     // { [playerId]: deltaCoins }
  }),

  onStart({ room }) {
    for (const p of room.players.values()) {
      if (p.coins == null) p.coins = 1000;
    }
  },

  onAction({ io, room, playerId, action, payload }) {
    const state = room.state;
    const player = room.players.get(playerId);
    if (!player) return { error: 'Người chơi không hợp lệ' };

    // --- Đặt thêm cược ---
    if (action === 'bet_add') {
      if (state.phase !== 'betting') return { error: 'Đang lắc, không đặt được' };
      if (state.ready[playerId]) return { error: 'Bạn đã sẵn sàng, hãy bỏ sẵn sàng để đổi cược' };

      const sym = payload?.symbol;
      const amount = Number(payload?.amount);
      if (!BAU_CUA_SYMBOLS.includes(sym)) return { error: 'Cửa không hợp lệ' };
      if (!Number.isInteger(amount) || amount <= 0) return { error: 'Số xu không hợp lệ' };
      if (player.coins < amount) return { error: 'Không đủ xu' };

      if (!state.bets[playerId]) state.bets[playerId] = {};
      state.bets[playerId][sym] = (state.bets[playerId][sym] || 0) + amount;
      player.coins -= amount;
      return {};
    }

    // --- Xóa cược ván này ---
    if (action === 'bet_clear') {
      if (state.phase !== 'betting') return { error: 'Không thể xóa lúc này' };
      if (state.ready[playerId]) return { error: 'Đã sẵn sàng' };
      const myBets = state.bets[playerId] || {};
      const total = Object.values(myBets).reduce((a, b) => a + b, 0);
      player.coins += total;
      state.bets[playerId] = {};
      return {};
    }

    // --- Sẵn sàng / Bỏ sẵn sàng ---
    if (action === 'ready') {
      if (state.phase !== 'betting') return { error: 'Không thể thay đổi' };
      state.ready[playerId] = !state.ready[playerId];

      const allIds = Array.from(room.players.keys());
      const allReady = allIds.every(id => state.ready[id]);

      if (allReady) {
        // Lắc 3 xúc xắc
        const dice = [
          Math.floor(Math.random() * 6),
          Math.floor(Math.random() * 6),
          Math.floor(Math.random() * 6)
        ];
        const counts = {};
        dice.forEach(d => {
          const sym = BAU_CUA_SYMBOLS[d];
          counts[sym] = (counts[sym] || 0) + 1;
        });

        const payouts = {};
        for (const [id, bets] of Object.entries(state.bets)) {
          const p = room.players.get(id);
          if (!p) continue;
          let delta = 0;
          for (const [sym, bet] of Object.entries(bets)) {
            const c = counts[sym] || 0;
            if (c > 0) {
              const winTotal = bet * (c + 1); // trả lại vốn + thắng c*N
              p.coins += winTotal;
              delta += bet * c;
            } else {
              delta -= bet;
            }
          }
          payouts[id] = delta;
        }

        state.dice = dice;
        state.payouts = payouts;
        state.phase = 'result';
      }
      return {};
    }

    // --- Sang ván mới ---
    if (action === 'next_round') {
      if (state.phase !== 'result') return { error: 'Chưa có kết quả' };
      if (room.hostId !== playerId) return { error: 'Chỉ chủ phòng được sang ván mới' };

      state.phase = 'betting';
      state.round += 1;
      state.bets = {};
      state.ready = {};
      state.dice = null;
      state.payouts = null;
      return {};
    }

    return { error: 'Hành động không hợp lệ' };
  }
};