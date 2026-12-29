import reaction from './reaction.js';
import tictactoe from './tictactoe.js';
import guess from './guess.js';
import baucua from './baucua.js';
import bacaay from './bacaay.js';

const GAMES = [reaction, tictactoe, guess, baucua, bacaay];

export function getGame(id) {
  return GAMES.find(g => g.id === id);
}

export function listGames() {
  return GAMES.map(({ id, name, description, minPlayers, maxPlayers }) => ({
    id, name, description, minPlayers, maxPlayers
  }));
}