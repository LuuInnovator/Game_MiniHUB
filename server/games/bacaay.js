const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = [
  { r: 'A', v: 1, p: 1 },
  { r: '2', v: 2, p: 2 },
  { r: '3', v: 3, p: 3 },
  { r: '4', v: 4, p: 4 },
  { r: '5', v: 5, p: 5 },
  { r: '6', v: 6, p: 6 },
  { r: '7', v: 7, p: 7 },
  { r: '8', v: 8, p: 8 },
  { r: '9', v: 9, p: 9 },
  { r: '10', v: 10, p: 10 },
  { r: 'J', v: 11, p: 10 },
  { r: 'Q', v: 12, p: 10 },
  { r: 'K', v: 13, p: 10 }
];

function createDeck() {
  const deck = [];
  for (const s of SUITS) {
    for (const rk of RANKS) {
      deck.push({ rank: rk.r, val: rk.v, point: rk.p, suit: s });
    }
  }
  // xáo trộn Fisher-Yates
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function evaluateHand(cards) {
  const vals = cards.map(c => c.val).sort((a, b) => a - b);
  const sum = cards.reduce((s, c) => s + c.point, 0);
  const points = sum % 10 === 0 ? 10 : sum % 10;

  // Sáp: 3 lá cùng số
  if (vals[0] === vals[1] && vals[1] === vals[2]) {
    return { type: 3, score: 300 + vals[2], label: `Sáp ${cards[0].rank}` };
  }

  // Liêng: 3 lá liên tiếp (A-2-3 hoặc Q-K-A tính)
  const isStraight =
    (vals[1] === vals[0] + 1 && vals[2] === vals[1] + 1) ||
    (vals[0] === 1 && vals[1] === 12 && vals[2] === 13); // Q-K-A

  if (isStraight) {
    return { type: 2, score: 200 + vals[2], label: 'Liêng' };
  }

  // Điểm thường
  return { type: 1, score: points, label: `${points} nút` };
}

export default {
  id: 'bacaay',
  name: 'Bài 3 Cây',
  description: '2–4 người, có Chương, đặt cược rồi Tố x2',
  minPlayers: 2,
  maxPlayers: 4,

  createState: () => ({
    phase: 'betting', // betting | playing | result
    round: 1,
    bankerId: null,
    bets: {},         // { [playerId]: number } (của người chơi với Chương)
    ready: {},        // { [playerId]: true }
    doubled: {},      // { [playerId]: true } (Tố x2)
    revealed: null,   // { [playerId]: { cards, evalData, bet } }
    results: null     // { [playerId]: delta }
  }),

  onStart({ room }) {
    const ids = Array.from(room.players.keys());
    for (const p of room.players.values()) {
      if (p.coins == null) p.coins = 2000;
    }
    room.state.bankerId = room.hostId || ids[0];
    initBets(room);
  },

  onAction({ io, room, playerId, action, payload }) {
    const state = room.state;
    const player = room.players.get(playerId);
    if (!player) return { error: 'Người chơi không hợp lệ' };

    // --- Đặt cược (giai đoạn betting, chỉ người không làm Chương) ---
    if (action === 'set_bet') {
      if (state.phase !== 'betting') return { error: 'Đã chia bài' };
      if (playerId === state.bankerId) return { error: 'Chương không đặt cược' };
      if (state.ready[playerId]) return { error: 'Đã chốt cược' };

      const amount = Number(payload?.amount);
      if (!Number.isInteger(amount) || amount < 50) return { error: 'Cược tối thiểu 50' };
      if (amount > player.coins) return { error: 'Không đủ xu' };

      state.bets[playerId] = amount;
      return {};
    }

    // --- Chốt cược ---
    if (action === 'ready_bet') {
      if (state.phase !== 'betting') return { error: 'Sai giai đoạn' };
      state.ready[playerId] = true;

      const nonBankers = Array.from(room.players.keys()).filter(id => id !== state.bankerId);
      if (nonBankers.every(id => state.ready[id])) {
        dealCards(io, room);
      }
      return {};
    }

    // --- Trong giai đoạn xem bài: Giữ (x1) hoặc Tố (x2) ---
    if (action === 'confirm_play') {
      if (state.phase !== 'playing') return { error: 'Sai giai đoạn' };
      if (playerId === state.bankerId) {
        state.ready[playerId] = true;
      } else {
        const double = Boolean(payload?.double);
        state.doubled[playerId] = double;
        state.ready[playerId] = true;
      }

      const allIds = Array.from(room.players.keys());
      if (allIds.every(id => state.ready[id])) {
        revealAndSettle(room);
      }
      return {};
    }

    // --- Sang ván mới (xoay vòng Chương) ---
    if (action === 'next_round') {
      if (state.phase !== 'result') return { error: 'Chưa xong ván' };
      if (room.hostId !== playerId) return { error: 'Chỉ chủ phòng được sang ván mới' };

      const ids = Array.from(room.players.keys());
      const curIdx = ids.indexOf(state.bankerId);
      const nextBanker = ids[(curIdx + 1) % ids.length];

      state.phase = 'betting';
      state.round += 1;
      state.bankerId = nextBanker;
      state.ready = {};
      state.doubled = {};
      state.revealed = null;
      state.results = null;
      initBets(room);
      return {};
    }

    return { error: 'Hành động không hợp lệ' };
  }
};

function initBets(room) {
  const state = room.state;
  state.bets = {};
  for (const [id, p] of room.players.entries()) {
    if (id !== state.bankerId) {
      state.bets[id] = Math.min(100, p.coins);
    }
  }
}

function dealCards(io, room) {
  const state = room.state;
  const deck = createDeck();
  const hands = {};

  for (const id of room.players.keys()) {
    const cards = deck.splice(0, 3);
    hands[id] = cards;
    const evalData = evaluateHand(cards);
    // Gửi bài riêng cho từng người
    io.to(id).emit('game:hand', { cards, evalData });
  }

  // Lưu tạm trên room để lúc lật bài dùng
  room._hands = hands;
  state.phase = 'playing';
  state.ready = {};
}

function revealAndSettle(room) {
  const state = room.state;
  const hands = room._hands || {};
  const bankerId = state.bankerId;
  const bankerHand = hands[bankerId];
  const bankerEval = evaluateHand(bankerHand);

  const revealed = {};
  const results = {};

  for (const [id, p] of room.players.entries()) {
    const cards = hands[id];
    const evalData = evaluateHand(cards);
    const bet = id === bankerId ? 0 : (state.bets[id] || 0);
    revealed[id] = { cards, evalData, bet, doubled: Boolean(state.doubled[id]) };
  }

  for (const [id, p] of room.players.entries()) {
    if (id === bankerId) continue;
    const myEval = revealed[id].evalData;
    let bet = revealed[id].bet * (revealed[id].doubled ? 2 : 1);
    bet = Math.min(bet, p.coins);

    let delta = 0;
    if (myEval.score > bankerEval.score) {
      delta = bet; // thắng Chương
    } else {
      delta = -bet; // thua Chương (hoà tính Chương thắng)
    }

    p.coins += delta;
    results[id] = delta;

    const banker = room.players.get(bankerId);
    if (banker) banker.coins -= delta;
  }
  results[bankerId] = Object.values(results).reduce((s, v) => s - v, 0);

  state.revealed = revealed;
  state.results = results;
  state.phase = 'result';
}