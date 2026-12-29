import { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import './App.css';

const SERVER_URL = import.meta.env.DEV ? 'http://localhost:4000' : '';
const socket = io(SERVER_URL || undefined);

const BAU_CUA_LIST = [
  { id: 'bau', label: 'Bầu', emoji: '🍈' },
  { id: 'cua', label: 'Cua', emoji: '🦀' },
  { id: 'tom', label: 'Tôm', emoji: '🦐' },
  { id: 'ca', label: 'Cá', emoji: '🐟' },
  { id: 'ga', label: 'Gà', emoji: '🐓' },
  { id: 'huou', label: 'Hươu', emoji: '🦌' }
];

export default function App() {
  const [games, setGames] = useState([]);
  const [screen, setScreen] = useState('home'); // home | lobby | playing | result
  const [roomId, setRoomId] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [gameType, setGameType] = useState(null);
  const [hostId, setHostId] = useState(null);
  const [minPlayers, setMinPlayers] = useState(2);
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [players, setPlayers] = useState([]);
  const [state, setState] = useState(null);
  const [myHand, setMyHand] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${SERVER_URL}/api/games`)
      .then(r => r.json())
      .then(setGames)
      .catch(() => setError('Không kết nối được server'));
  }, []);

  const resetToHome = useCallback(() => {
    setScreen('home');
    setRoomId('');
    setGameType(null);
    setState(null);
    setMyHand(null);
    setResult(null);
    setPlayers([]);
    setHostId(null);
    socket.emit('room:leave');
  }, []);

  useEffect(() => {
    const onRoomUpdated = (data) => {
      if (data.players) setPlayers(data.players);
      if (data.minPlayers != null) setMinPlayers(data.minPlayers);
      if (data.maxPlayers) setMaxPlayers(data.maxPlayers);
      if (data.hostId) setHostId(data.hostId);
    };

    const onGameStarted = (data) => {
      setGameType(data.gameType);
      setState(data.state);
      setPlayers(data.players || []);
      if (data.hostId) setHostId(data.hostId);
      setMyHand(null);
      setResult(null);
      setScreen('playing');
    };

    const onGameState = (data) => {
      setState(data.state);
      if (data.players) setPlayers(data.players);
    };

    const onGameHand = (data) => {
      setMyHand(data);
    };

    const onGameError = (msg) => {
      setError(msg);
      setTimeout(() => setError(''), 2500);
    };

    const onGameResult = ({ winner, reason }) => {
      setResult({ winner, reason });
      setScreen('result');
    };

    socket.on('room:updated', onRoomUpdated);
    socket.on('game:started', onGameStarted);
    socket.on('game:state', onGameState);
    socket.on('game:hand', onGameHand);
    socket.on('game:error', onGameError);
    socket.on('game:result', onGameResult);

    return () => {
      socket.off('room:updated', onRoomUpdated);
      socket.off('game:started', onGameStarted);
      socket.off('game:state', onGameState);
      socket.off('game:hand', onGameHand);
      socket.off('game:error', onGameError);
      socket.off('game:result', onGameResult);
    };
  }, []);

  const createRoom = (type) => {
    socket.emit('room:create', { gameType: type }, (res) => {
      if (res.error) return setError(res.error);
      setRoomId(res.roomId);
      setGameType(type);
      if (res.status !== 'playing') setScreen('lobby');
    });
  };

  const joinRoom = () => {
    if (!joinCode.trim()) return setError('Nhập mã phòng');
    socket.emit('room:join', { roomId: joinCode.trim() }, (res) => {
      if (res.error) return setError(res.error);
      setRoomId(res.roomId);
      setGameType(res.gameType);
      if (res.status !== 'playing') setScreen('lobby');
    });
  };

  const startGame = () => {
    socket.emit('room:start', { roomId }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const sendAction = (action, payload) => {
    socket.emit('game:action', { roomId, action, payload });
  };

  const isHost = hostId === socket.id;
  const isWideGame = gameType === 'baucua' || gameType === 'bacaay';

  return (
    <div className="app">
      {error && <div className="toast">{error}</div>}

      {screen === 'home' && (
        <div className="panel">
          <h1>🎮 Mini Game Hub</h1>
          <p className="sub">Chọn game để tạo phòng, hoặc nhập mã phòng để vào</p>

          <div className="grid">
            {games.map(g => (
              <div key={g.id} className="card" onClick={() => createRoom(g.id)}>
                <h3>{g.name}</h3>
                <p>{g.description}</p>
                <span>{g.minPlayers}–{g.maxPlayers} người</span>
              </div>
            ))}
          </div>

          <div className="join-row">
            <input
              value={joinCode}
              onChange={e => setJoinCode(e.target.value)}
              placeholder="Nhập mã phòng..."
            />
            <button onClick={joinRoom}>Vào phòng</button>
          </div>
        </div>
      )}

      {screen === 'lobby' && (
        <div className="panel">
          <h2>⏳ Phòng chờ</h2>
          <p>Mã phòng:</p>
          <div className="room-code">{roomId}</div>
          <p>Người chơi: <b>{players.length}/{maxPlayers}</b> (tối thiểu {minPlayers})</p>
          <div className="players-list">
            {players.map((p, i) => (
              <span key={p.id} className="pill">
                {p.id === socket.id ? 'Bạn' : `Người ${i + 1}`}
                {p.id === hostId ? ' 👑' : ''} — {p.coins ?? 0} xu
              </span>
            ))}
          </div>

          {isHost ? (
            <button
              disabled={players.length < minPlayers}
              onClick={startGame}
              style={{ marginTop: 16 }}
            >
              Bắt đầu game
            </button>
          ) : (
            <p className="sub">Chờ chủ phòng 👑 bấm bắt đầu...</p>
          )}

          <br />
          <button className="secondary" onClick={resetToHome}>Rời phòng</button>
        </div>
      )}

      {screen === 'playing' && state && (
        <div className={isWideGame ? 'panel wide' : 'panel'}>
          {gameType === 'reaction' && (
            <>
              <h2>⚡ Thử Thách Phản Xạ</h2>
              <p>Ai bấm nhanh hơn sẽ thắng!</p>
              <button
                className="big-btn"
                onClick={() => sendAction('click')}
              >
                BẤM NGAY!
              </button>
            </>
          )}

          {gameType === 'tictactoe' && (
            <TicTacToe
              state={state}
              players={players}
              myId={socket.id}
              onMove={(cell) => sendAction('move', { cell })}
            />
          )}

          {gameType === 'guess' && (
            <Guess
              state={state}
              myId={socket.id}
              onGuess={(number) => sendAction('guess', { number })}
            />
          )}

          {gameType === 'baucua' && (
            <BauCua
              state={state}
              players={players}
              myId={socket.id}
              isHost={isHost}
              onAction={sendAction}
            />
          )}

          {gameType === 'bacaay' && (
            <BaCay
              state={state}
              players={players}
              myId={socket.id}
              isHost={isHost}
              myHand={myHand}
              onAction={sendAction}
            />
          )}

          <br />
          <button className="secondary" onClick={resetToHome}>Rời phòng</button>
        </div>
      )}

      {screen === 'result' && result && (
        <div className="panel">
          <h1>
            {result.winner === 'draw'
              ? '🤝 Hòa!'
              : result.winner === socket.id
                ? result.reason === 'opponent_left'
                  ? '🏆 Đối thủ đã thoát — Bạn thắng!'
                  : '🎉 Bạn thắng!'
                : '😢 Bạn thua'}
          </h1>
          <button onClick={resetToHome}>Về trang chủ</button>
        </div>
      )}
    </div>
  );
}

// ================= CARO 3x3 =================
function TicTacToe({ state, players, myId, onMove }) {
  const me = players.find(p => p.id === myId);
  const mySymbol = me?.symbol;
  const isMyTurn = mySymbol === state.turn;

  return (
    <div>
      <h2>❌ Caro 3x3 ⭕</h2>
      <p>
        Bạn là <b>{mySymbol}</b> — Lượt hiện tại: <b>{state.turn}</b>{' '}
        {isMyTurn ? '(Lượt bạn)' : '(Đối thủ)'}
      </p>
      <div className="board">
        {state.board.map((cell, i) => (
          <button
            key={i}
            disabled={Boolean(cell) || !isMyTurn}
            onClick={() => onMove(i)}
            className={`cell ${cell === 'X' ? 'x' : cell === 'O' ? 'o' : ''}`}
          >
            {cell}
          </button>
        ))}
      </div>
    </div>
  );
}

// ================= ĐOÁN SỐ =================
function Guess({ state, myId, onGuess }) {
  const [num, setNum] = useState('');
  const isMyTurn = state.turn === myId;

  const submit = () => {
    if (!num) return;
    onGuess(Number(num));
    setNum('');
  };

  return (
    <div>
      <h2>🔢 Đoán số 1–100</h2>
      <p>
        Lượt của: <b>{isMyTurn ? 'Bạn' : 'Đối thủ'}</b>
      </p>
      <div className="join-row">
        <input
          type="number"
          min="1"
          max="100"
          value={num}
          disabled={!isMyTurn}
          onChange={e => setNum(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submit()}
          placeholder="Nhập số 1–100"
        />
        <button disabled={!isMyTurn} onClick={submit}>Đoán</button>
      </div>
      <ul className="history">
        {[...state.history].reverse().map((h, i) => (
          <li key={i}>
            {h.playerId === myId ? 'Bạn' : 'Đối thủ'} đoán <b>{h.guess}</b> → {h.hint}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ================= BẦU CUA =================
function BauCua({ state, players, myId, isHost, onAction }) {
  const [chip, setChip] = useState(100);
  const me = players.find(p => p.id === myId);
  const myBets = state.bets?.[myId] || {};
  const isReady = Boolean(state.ready?.[myId]);
  const totalBet = Object.values(myBets).reduce((a, b) => a + b, 0);

  const bet = (symbol) => {
    onAction('bet_add', { symbol, amount: chip });
  };

  return (
    <div>
      <h2>🎲 Bầu Cua Tôm Cá — Ván {state.round}</h2>
      <p>
        Xu của bạn: <b className="gold">{me?.coins} xu</b> — Đang cược: <b>{totalBet} xu</b>
      </p>

      {state.phase === 'betting' && (
        <>
          <div className="chips">
            {[50, 100, 200, 500].map(v => (
              <button
                key={v}
                className={chip === v ? 'chip active' : 'chip'}
                onClick={() => setChip(v)}
              >
                {v}
              </button>
            ))}
            <button className="secondary" onClick={() => onAction('bet_clear')}>
              Xóa cược
            </button>
          </div>

          <div className="baucua-grid">
            {BAU_CUA_LIST.map(sym => (
              <div
                key={sym.id}
                className="baucua-cell"
                onClick={() => !isReady && bet(sym.id)}
              >
                <div className="emoji">{sym.emoji}</div>
                <div>{sym.label}</div>
                <div className="bet-badge">
                  {myBets[sym.id] ? `${myBets[sym.id]} xu` : '—'}
                </div>
              </div>
            ))}
          </div>

          <button
            className={isReady ? 'secondary' : 'big-btn'}
            onClick={() => onAction('ready')}
            style={{ marginTop: 16 }}
          >
            {isReady ? 'Hủy sẵn sàng' : 'Sẵn sàng lắc xúc xắc'}
          </button>
        </>
      )}

      {state.phase === 'result' && state.dice && (
        <div style={{ marginTop: 24 }}>
          <h3>Kết quả lắc:</h3>
          <div className="dice-row">
            {state.dice.map((idx, i) => {
              const sym = BAU_CUA_LIST[idx];
              return (
                <div key={i} className="die">
                  <div className="emoji">{sym.emoji}</div>
                  <div>{sym.label}</div>
                </div>
              );
            })}
          </div>

          <div className="players-list" style={{ marginTop: 16 }}>
            {players.map(p => {
              const delta = state.payouts?.[p.id] ?? 0;
              return (
                <span key={p.id} className="pill">
                  {p.id === myId ? 'Bạn' : 'Người chơi'}:{' '}
                  <b className={delta >= 0 ? 'green' : 'red'}>
                    {delta >= 0 ? `+${delta}` : delta} xu
                  </b> (còn {p.coins} xu)
                </span>
              );
            })}
          </div>

          {isHost && (
            <button
              className="big-btn"
              onClick={() => onAction('next_round')}
              style={{ marginTop: 16 }}
            >
              Ván tiếp theo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ================= BÀI 3 CÂY =================
function CardView({ card }) {
  const red = card.suit === '♥' || card.suit === '♦';
  return (
    <div className={`playing-card ${red ? 'red' : 'black'}`}>
      <div>{card.rank}</div>
      <div>{card.suit}</div>
    </div>
  );
}

function BaCay({ state, players, myId, isHost, myHand, onAction }) {
  const bankerId = state.bankerId;
  const isBanker = myId === bankerId;
  const banker = players.find(p => p.id === bankerId);
  const me = players.find(p => p.id === myId);
  const isReady = Boolean(state.ready?.[myId]);

  return (
    <div>
      <h2>🃏 Bài 3 Cây — Ván {state.round}</h2>
      <p>
        Chương 👑: <b>{bankerId === myId ? 'Bạn' : 'Người chơi khác'}</b> ({banker?.coins} xu)
        {' — '} Xu của bạn: <b className="gold">{me?.coins} xu</b>
      </p>

      {/* GIAI ĐOẠN ĐẶT CƯỢC */}
      {state.phase === 'betting' && (
        <div style={{ marginTop: 16 }}>
          <h3>Đặt cược với Chương</h3>
          <div className="players-list">
            {players.filter(p => p.id !== bankerId).map(p => (
              <span key={p.id} className="pill">
                {p.id === myId ? 'Bạn' : 'Người chơi'}:{' '}
                {state.bets?.[p.id] ?? 0} xu{' '}
                {state.ready?.[p.id] ? '✅' : '⏳'}
              </span>
            ))}
          </div>

          {!isBanker && !isReady && (
            <div className="chips" style={{ marginTop: 16 }}>
              {[50, 100, 200, 500].map(v => (
                <button
                  key={v}
                  className={(state.bets?.[myId] || 0) === v ? 'chip active' : 'chip'}
                  onClick={() => onAction('set_bet', { amount: v })}
                >
                  {v}
                </button>
              ))}
              <button
                className="big-btn"
                onClick={() => onAction('ready_bet')}
              >
                Chốt cược
              </button>
            </div>
          )}

          {isBanker && <p className="sub">Chờ mọi người chốt cược để chia bài...</p>}
        </div>
      )}

      {/* GIAI ĐOẠN XEM BÀI & TỐ */}
      {state.phase === 'playing' && (
        <div style={{ marginTop: 16 }}>
          <h3>Bài của bạn ({myHand?.evalData?.label || '...'}):</h3>
          <div className="hand-row">
            {myHand?.cards?.map((c, i) => <CardView key={i} card={c} />)}
          </div>

          {!isReady && (
            <div className="chips" style={{ marginTop: 16 }}>
              {!isBanker ? (
                <>
                  <button
                    onClick={() => onAction('confirm_play', { double: false })}
                  >
                    Giữ cược (x1) & Mở bài
                  </button>
                  <button
                    className="big-btn"
                    onClick={() => onAction('confirm_play', { double: true })}
                  >
                    Tố x2 & Mở bài
                  </button>
                </>
              ) : (
                <button onClick={() => onAction('confirm_play')}>
                  Mở bài
                </button>
              )}
            </div>
          )}

          {isReady && <p className="sub">Đang chờ mọi người lật bài...</p>}
        </div>
      )}

      {/* GIAI ĐOẠN LẬT BÀI */}
      {state.phase === 'result' && state.revealed && (
        <div style={{ marginTop: 16 }}>
          <h3>Kết quả ván {state.round}:</h3>
          <div className="reveal-list">
            {players.map(p => {
              const info = state.revealed[p.id];
              const delta = state.results?.[p.id] ?? 0;
              if (!info) return null;
              return (
                <div key={p.id} className="reveal-row">
                  <div>
                    <b>
                      {p.id === myId ? 'Bạn' : 'Người chơi'}
                      {p.id === bankerId ? ' (Chương 👑)' : ''}
                    </b>{' '}
                    — {info.evalData.label}
                    {info.doubled ? ' (Tố x2)' : ''}
                    {p.id !== bankerId ? ` — Cược ${info.bet * (info.doubled ? 2 : 1)} xu` : ''}
                  </div>
                  <div className="hand-row small">
                    {info.cards.map((c, i) => <CardView key={i} card={c} />)}
                  </div>
                  <div className={delta >= 0 ? 'green' : 'red'}>
                    {delta >= 0 ? `+${delta}` : delta} xu (còn {p.coins})
                  </div>
                </div>
              );
            })}
          </div>

          {isHost && (
            <button
              className="big-btn"
              onClick={() => onAction('next_round')}
              style={{ marginTop: 16 }}
            >
              Ván tiếp theo
            </button>
          )}
        </div>
      )}
    </div>
  );
}