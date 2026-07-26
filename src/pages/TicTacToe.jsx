import { useState, useEffect, useCallback } from "react";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import "./TicTacToe.css";

// ── Minimax AI ──────────────────────────────────────────────
const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

function getWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  return null;
}

function minimax(board, depth, isMaximizing) {
  const result = getWinner(board);
  if (result) return result.winner === "O" ? 10 - depth : depth - 10;
  if (board.every(Boolean)) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = "O";
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = "X";
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = null;
      }
    }
    return best;
  }
}

function getBestMove(board) {
  let bestScore = -Infinity;
  let bestMove = -1;
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = "O";
      const score = minimax(board, 0, false);
      board[i] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
  }
  return bestMove;
}

// ── Component ───────────────────────────────────────────────
const EMPTY = Array(9).fill(null);

export default function TicTacToe() {
  useEffect(() => { document.title = "Tic-Tac-Toe vs AI — birdsofp.com"; }, []);
  const [board, setBoard] = useState(EMPTY);
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [score, setScore] = useState({ wins: 0, losses: 0, draws: 0 });
  const [gameOver, setGameOver] = useState(false);

  const winResult = getWinner(board);
  const isDraw = !winResult && board.every(Boolean);

  // Computer move
  useEffect(() => {
    if (isPlayerTurn || gameOver) return;

    const timer = setTimeout(() => {
      setBoard((prev) => {
        const copy = [...prev];
        const move = getBestMove(copy);
        if (move === -1) return prev;
        copy[move] = "O";
        return copy;
      });
      setIsPlayerTurn(true);
    }, 400);

    return () => clearTimeout(timer);
  }, [isPlayerTurn, gameOver]);

  // Detect end
  useEffect(() => {
    if (gameOver) return;
    const result = getWinner(board);
    if (result) {
      setGameOver(true);
      setScore((s) => ({
        ...s,
        wins: result.winner === "X" ? s.wins + 1 : s.wins,
        losses: result.winner === "O" ? s.losses + 1 : s.losses,
      }));
    } else if (board.every(Boolean)) {
      setGameOver(true);
      setScore((s) => ({ ...s, draws: s.draws + 1 }));
    }
  }, [board, gameOver]);

  function handleClick(i) {
    if (!isPlayerTurn || board[i] || gameOver) return;
    const next = [...board];
    next[i] = "X";
    setBoard(next);
    setIsPlayerTurn(false);
  }

  function reset() {
    setBoard(EMPTY);
    setIsPlayerTurn(true);
    setGameOver(false);
  }

  let status;
  if (winResult) {
    status = winResult.winner === "X" ? "You win! 🎉" : "Computer wins!";
  } else if (isDraw) {
    status = "It's a draw!";
  } else if (isPlayerTurn) {
    status = "Your turn (X)";
  } else {
    status = "Computer is thinking…";
  }

  return (
    <div className="ttt-page">
      <GameHeader
        title={content.games.tictactoe.title}
        subtitle={content.games.tictactoe.subtitle}
        backLabel={content.nav.backHome}
      />
      <div className="ttt-container">
        {/* Scoreboard */}
        <div className="scoreboard">
          <div className="score-item">
            <span className="score-label">You</span>
            <span className="score-value wins">{score.wins}</span>
          </div>
          <div className="score-item">
            <span className="score-label">Draws</span>
            <span className="score-value draws">{score.draws}</span>
          </div>
          <div className="score-item">
            <span className="score-label">Computer</span>
            <span className="score-value losses">{score.losses}</span>
          </div>
        </div>

        {/* Status */}
        <div className={`status ${gameOver ? "status-over" : ""}`}>{status}</div>

        {/* Board */}
        <div className="board">
          {board.map((cell, i) => {
            const isWinCell = winResult?.line.includes(i);
            return (
              <button
                key={i}
                className={`cell ${cell ? "cell-filled" : ""} ${isWinCell ? "cell-win" : ""} ${!cell && !gameOver && isPlayerTurn ? "cell-hover" : ""}`}
                onClick={() => handleClick(i)}
                aria-label={`Cell ${i + 1}`}
              >
                <span className={cell === "X" ? "mark-x" : "mark-o"}>{cell}</span>
              </button>
            );
          })}
        </div>

        <button className="reset-btn" onClick={reset}>
          New Game
        </button>
      </div>
    </div>
  );
}
