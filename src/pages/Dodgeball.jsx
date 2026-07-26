import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import "./Dodgeball.css";

const ARENA_WIDTH = 900;
const ARENA_HEIGHT = 560;
const PLAYER_SIZE = 28;
const ENEMY_SIZE = 26;
const PROJECTILE_SIZE = 12;
const PLAYER_BASE_SPEED = 4.2;
const PLAYER_THROW_SPEED = 7.8;
const ENEMY_THROW_SPEED = 3.4;
const WAVE_DURATION_MS = 18000;
const UPGRADE_CHOICES = 3;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rand = (min, max) => Math.random() * (max - min) + min;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const createPlayer = (overrides = {}) => ({
  x: ARENA_WIDTH / 2,
  y: ARENA_HEIGHT / 2,
  size: PLAYER_SIZE,
  speed: PLAYER_BASE_SPEED,
  hp: 3,
  maxHp: 3,
  cooldownMs: 360,
  projectileSpeed: PLAYER_THROW_SPEED,
  pierce: 0,
  multiShot: 1,
  shield: 0,
  ...overrides,
});

function createEnemy(id, wave) {
  const side = Math.floor(Math.random() * 4);
  let x = 0;
  let y = 0;

  if (side === 0) {
    x = rand(40, ARENA_WIDTH - 40);
    y = 24;
  } else if (side === 1) {
    x = ARENA_WIDTH - 24;
    y = rand(40, ARENA_HEIGHT - 40);
  } else if (side === 2) {
    x = rand(40, ARENA_WIDTH - 40);
    y = ARENA_HEIGHT - 24;
  } else {
    x = 24;
    y = rand(40, ARENA_HEIGHT - 40);
  }

  return {
    id,
    x,
    y,
    size: ENEMY_SIZE,
    hp: 1,
    moveSpeed: 0.45 + wave * 0.04,
    throwCooldown: Math.max(550, 1450 - wave * 45 + rand(-120, 120)),
    throwTimer: rand(80, 700),
  };
}

function getUpgradePool() {
  return [
    {
      id: "speed",
      title: "Quick Feet",
      description: "+0.7 movement speed",
      apply: (state) => ({
        ...state,
        player: { ...state.player, speed: state.player.speed + 0.7 },
      }),
    },
    {
      id: "cooldown",
      title: "Fast Hands",
      description: "Throw faster",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          cooldownMs: Math.max(120, state.player.cooldownMs - 55),
        },
      }),
    },
    {
      id: "heal",
      title: "Bandage",
      description: "+1 HP",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          hp: Math.min(state.player.maxHp, state.player.hp + 1),
        },
      }),
    },
    {
      id: "heart",
      title: "Extra Heart",
      description: "+1 max HP and heal 1",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          maxHp: state.player.maxHp + 1,
          hp: Math.min(state.player.maxHp + 1, state.player.hp + 1),
        },
      }),
    },
    {
      id: "velocity",
      title: "Cannon Arm",
      description: "Faster throws",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          projectileSpeed: state.player.projectileSpeed + 1.4,
        },
      }),
    },
    {
      id: "split",
      title: "Split Shot",
      description: "Throw 2 balls at once",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          multiShot: Math.min(3, state.player.multiShot + 1),
        },
      }),
    },
    {
      id: "shield",
      title: "Bubble Shield",
      description: "Block the next hit",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          shield: state.player.shield + 1,
        },
      }),
    },
    {
      id: "pierce",
      title: "Piercing Throw",
      description: "Your throws pass through +1 enemy",
      apply: (state) => ({
        ...state,
        player: {
          ...state.player,
          pierce: Math.min(3, state.player.pierce + 1),
        },
      }),
    },
  ];
}

function pickUpgrades() {
  return [...getUpgradePool()]
    .sort(() => Math.random() - 0.5)
    .slice(0, UPGRADE_CHOICES);
}

export default function Dodgeball() {
  const [player, setPlayer] = useState(() => createPlayer());
  const [enemies, setEnemies] = useState([]);
  const [projectiles, setProjectiles] = useState([]);
  const [wave, setWave] = useState(1);
  const [score, setScore] = useState(0);
  const [gameState, setGameState] = useState("menu"); // menu | playing | upgrade | gameover
  const [status, setStatus] = useState("Survive the gym class gauntlet.");
  const [upgrades, setUpgrades] = useState([]);
  const [highScore, setHighScore] = useState(() => {
    const stored = window.localStorage.getItem("dodgeball-highscore");
    return stored ? Number(stored) : 0;
  });

  const arenaRef = useRef(null);
  const keysRef = useRef({});
  const mouseRef = useRef({ x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 });
  const playerRef = useRef(player);
  const enemiesRef = useRef(enemies);
  const projectilesRef = useRef(projectiles);
  const lastThrowRef = useRef(0);
  const nextProjectileId = useRef(1);
  const nextEnemyId = useRef(1);
  const animationFrameRef = useRef(0);
  const waveStartedAtRef = useRef(0);

  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  useEffect(() => {
    enemiesRef.current = enemies;
  }, [enemies]);

  useEffect(() => {
    projectilesRef.current = projectiles;
  }, [projectiles]);

  useEffect(() => {
    const onKeyDown = (event) => {
      keysRef.current[event.key.toLowerCase()] = true;
      if (event.key === " ") {
        event.preventDefault();
      }
    };

    const onKeyUp = (event) => {
      keysRef.current[event.key.toLowerCase()] = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const startRun = useCallback(() => {
    const freshPlayer = createPlayer();
    const openingEnemies = Array.from({ length: 4 }, () => createEnemy(nextEnemyId.current++, 1));

    setPlayer(freshPlayer);
    setEnemies(openingEnemies);
    setProjectiles([]);
    setWave(1);
    setScore(0);
    setUpgrades([]);
    setStatus("Wave 1 · Dodge and fire with the mouse.");
    setGameState("playing");
    lastThrowRef.current = 0;
    waveStartedAtRef.current = performance.now();
  }, []);

  const firePlayerShot = useCallback((timestamp) => {
    const currentPlayer = playerRef.current;
    if (timestamp - lastThrowRef.current < currentPlayer.cooldownMs) return;

    lastThrowRef.current = timestamp;
    const dxBase = mouseRef.current.x - currentPlayer.x;
    const dyBase = mouseRef.current.y - currentPlayer.y;
    const length = Math.hypot(dxBase, dyBase) || 1;
    const dirX = dxBase / length;
    const dirY = dyBase / length;

    const shots = [];
    const spreadValues = currentPlayer.multiShot === 1
      ? [0]
      : currentPlayer.multiShot === 2
        ? [-0.12, 0.12]
        : [-0.18, 0, 0.18];

    for (const spread of spreadValues) {
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      shots.push({
        id: nextProjectileId.current++,
        x: currentPlayer.x,
        y: currentPlayer.y,
        size: PROJECTILE_SIZE,
        vx: (dirX * cos - dirY * sin) * currentPlayer.projectileSpeed,
        vy: (dirX * sin + dirY * cos) * currentPlayer.projectileSpeed,
        owner: "player",
        pierceLeft: currentPlayer.pierce,
      });
    }

    setProjectiles((prev) => [...prev, ...shots]);
  }, []);

  const beginNextWave = useCallback(() => {
    const nextWave = wave + 1;
    setWave(nextWave);
    setEnemies(Array.from({ length: 4 + nextWave }, () => createEnemy(nextEnemyId.current++, nextWave)));
    setProjectiles([]);
    setStatus(`Wave ${nextWave} · Stay alive.`);
    setGameState("playing");
    waveStartedAtRef.current = performance.now();
  }, [wave]);

  const applyUpgrade = useCallback((upgrade) => {
    setPlayer((prev) => {
      const result = upgrade.apply({ player: prev });
      return result.player;
    });
    setStatus(`${upgrade.title} equipped.`);
    setUpgrades([]);

    setTimeout(() => {
      beginNextWave();
    }, 120);
  }, [beginNextWave]);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      window.localStorage.setItem("dodgeball-highscore", String(score));
    }
  }, [score, highScore]);

  useEffect(() => {
    if (gameState !== "playing") return undefined;

    const loop = (timestamp) => {
      const currentKeys = keysRef.current;
      const currentPlayer = playerRef.current;
      const currentEnemies = enemiesRef.current;
      const currentProjectiles = projectilesRef.current;

      let nextPlayer = currentPlayer;
      let moved = false;
      let moveX = 0;
      let moveY = 0;

      if (currentKeys["w"] || currentKeys["arrowup"]) moveY -= 1;
      if (currentKeys["s"] || currentKeys["arrowdown"]) moveY += 1;
      if (currentKeys["a"] || currentKeys["arrowleft"]) moveX -= 1;
      if (currentKeys["d"] || currentKeys["arrowright"]) moveX += 1;

      if (moveX !== 0 || moveY !== 0) {
        const magnitude = Math.hypot(moveX, moveY) || 1;
        const normalizedX = moveX / magnitude;
        const normalizedY = moveY / magnitude;
        nextPlayer = {
          ...currentPlayer,
          x: clamp(currentPlayer.x + normalizedX * currentPlayer.speed, 18, ARENA_WIDTH - 18),
          y: clamp(currentPlayer.y + normalizedY * currentPlayer.speed, 18, ARENA_HEIGHT - 18),
        };
        moved = true;
      }

      if (currentKeys[" "]) {
        firePlayerShot(timestamp);
      }

      const updatedEnemies = [];
      const spawnedEnemyProjectiles = [];
      for (const enemy of currentEnemies) {
        const dx = nextPlayer.x - enemy.x;
        const dy = nextPlayer.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        const dirX = dx / length;
        const dirY = dy / length;

        const updatedEnemy = {
          ...enemy,
          x: clamp(enemy.x + dirX * enemy.moveSpeed, 16, ARENA_WIDTH - 16),
          y: clamp(enemy.y + dirY * enemy.moveSpeed, 16, ARENA_HEIGHT - 16),
          throwTimer: enemy.throwTimer + 16,
        };

        if (updatedEnemy.throwTimer >= updatedEnemy.throwCooldown) {
          updatedEnemy.throwTimer = 0;
          spawnedEnemyProjectiles.push({
            id: nextProjectileId.current++,
            x: updatedEnemy.x,
            y: updatedEnemy.y,
            size: PROJECTILE_SIZE,
            vx: dirX * ENEMY_THROW_SPEED,
            vy: dirY * ENEMY_THROW_SPEED,
            owner: "enemy",
            pierceLeft: 0,
          });
        }

        updatedEnemies.push(updatedEnemy);
      }

      const remainingEnemies = [...updatedEnemies];
      const nextProjectiles = [];
      let playerWasHit = false;
      let enemiesDefeatedThisFrame = 0;

      for (const projectile of [...currentProjectiles, ...spawnedEnemyProjectiles]) {
        let nextProjectile = {
          ...projectile,
          x: projectile.x + projectile.vx,
          y: projectile.y + projectile.vy,
        };

        const outOfBounds =
          nextProjectile.x < -20 ||
          nextProjectile.x > ARENA_WIDTH + 20 ||
          nextProjectile.y < -20 ||
          nextProjectile.y > ARENA_HEIGHT + 20;

        if (outOfBounds) continue;

        if (nextProjectile.owner === "enemy") {
          if (distance(nextProjectile, nextPlayer) < (nextProjectile.size + nextPlayer.size) * 0.55) {
            playerWasHit = true;
            continue;
          }
        } else {
          let consumed = false;
          for (let i = remainingEnemies.length - 1; i >= 0; i -= 1) {
            const enemy = remainingEnemies[i];
            if (distance(nextProjectile, enemy) < (nextProjectile.size + enemy.size) * 0.58) {
              remainingEnemies.splice(i, 1);
              enemiesDefeatedThisFrame += 1;
              if (nextProjectile.pierceLeft > 0) {
                nextProjectile = {
                  ...nextProjectile,
                  pierceLeft: nextProjectile.pierceLeft - 1,
                };
              } else {
                consumed = true;
              }
              break;
            }
          }
          if (consumed) continue;
        }

        nextProjectiles.push(nextProjectile);
      }

      if (moved) setPlayer(nextPlayer);
      setEnemies(remainingEnemies);
      setProjectiles(nextProjectiles);

      if (enemiesDefeatedThisFrame > 0) {
        setScore((prev) => prev + enemiesDefeatedThisFrame * 10);
      }

      if (playerWasHit) {
        setPlayer((prev) => {
          if (prev.shield > 0) {
            setStatus("Shield blocked the hit.");
            return { ...prev, shield: prev.shield - 1 };
          }

          const nextHp = prev.hp - 1;
          if (nextHp <= 0) {
            setStatus("You got drilled.");
            setGameState("gameover");
            return { ...prev, hp: 0 };
          }

          setStatus(`You were hit. ${nextHp} HP left.`);
          return { ...prev, hp: nextHp };
        });
      }

      const waveElapsed = timestamp - waveStartedAtRef.current;
      if (remainingEnemies.length === 0 || waveElapsed >= WAVE_DURATION_MS) {
        setScore((prev) => prev + wave * 25);
        setUpgrades(pickUpgrades());
        setGameState("upgrade");
        setStatus("Wave clear. Pick an upgrade.");
        setProjectiles([]);
        setEnemies([]);
        return;
      }

      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [firePlayerShot, gameState, wave]);

  const timeLeft = useMemo(() => {
    if (gameState !== "playing") return null;
    return Math.max(0, Math.ceil((WAVE_DURATION_MS - (performance.now() - waveStartedAtRef.current)) / 1000));
  }, [gameState, enemies, projectiles, player]);

  const handleArenaMouseMove = (event) => {
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouseRef.current = {
      x: ((event.clientX - rect.left) / rect.width) * ARENA_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * ARENA_HEIGHT,
    };
  };

  const handleArenaClick = () => {
    if (gameState === "playing") {
      firePlayerShot(performance.now());
    }
  };

  return (
    <div className="dodgeball-page">
      <GameHeader
        title={content.games.dodgeball.title}
        subtitle={content.games.dodgeball.headerSub}
        backTo="/arcade"
        backLabel={content.nav.backArcade}
      />
      <div className="dodgeball-shell">
        <div style={styles.hud}>
          <div style={styles.hudCard}><span style={styles.hudLabel}>Wave</span><strong>{wave}</strong></div>
          <div style={styles.hudCard}><span style={styles.hudLabel}>Score</span><strong>{score}</strong></div>
          <div style={styles.hudCard}><span style={styles.hudLabel}>Best</span><strong>{highScore}</strong></div>
          <div style={styles.hudCard}><span style={styles.hudLabel}>HP</span><strong>{player.hp}/{player.maxHp}</strong></div>
          <div style={styles.hudCard}><span style={styles.hudLabel}>Shield</span><strong>{player.shield}</strong></div>
          <div style={styles.hudCard}><span style={styles.hudLabel}>Timer</span><strong>{timeLeft ?? "—"}</strong></div>
        </div>

        <div style={styles.statusBar}>{status}</div>

        <div
          ref={arenaRef}
          style={styles.arena}
          onMouseMove={handleArenaMouseMove}
          onClick={handleArenaClick}
          role="button"
          tabIndex={0}
          aria-label="Dodgeball arena"
        >
          <div style={{ ...styles.centerLine, left: "50%" }} />

          {gameState === "menu" && (
            <div style={styles.overlay}>
              <div style={styles.overlayCard}>
                <h2 style={styles.overlayTitle}>Gym Class Chaos</h2>
                <p style={styles.overlayText}>Move with WASD or arrow keys. Aim with the mouse. Click or press space to throw.</p>
                <button style={styles.mainButton} onClick={startRun}>Start Run</button>
              </div>
            </div>
          )}

          {gameState === "upgrade" && (
            <div style={styles.overlay}>
              <div style={{ ...styles.overlayCard, maxWidth: 760 }}>
                <h2 style={styles.overlayTitle}>Choose Your Upgrade</h2>
                <div style={styles.upgradeGrid}>
                  {upgrades.map((upgrade) => (
                    <button
                      key={upgrade.id}
                      style={styles.upgradeCard}
                      onClick={() => applyUpgrade(upgrade)}
                    >
                      <strong style={styles.upgradeTitle}>{upgrade.title}</strong>
                      <span style={styles.upgradeDescription}>{upgrade.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {gameState === "gameover" && (
            <div style={styles.overlay}>
              <div style={styles.overlayCard}>
                <h2 style={styles.overlayTitle}>Out</h2>
                <p style={styles.overlayText}>Final score: {score}</p>
                <button style={styles.mainButton} onClick={startRun}>Play Again</button>
              </div>
            </div>
          )}

          <div
            style={{
              ...styles.player,
              width: player.size,
              height: player.size,
              transform: `translate(${player.x - player.size / 2}px, ${player.y - player.size / 2}px)`,
              boxShadow: player.shield > 0 ? "0 0 0 6px rgba(129, 230, 217, 0.22)" : styles.player.boxShadow,
            }}
          />

          {enemies.map((enemy) => (
            <div
              key={enemy.id}
              style={{
                ...styles.enemy,
                width: enemy.size,
                height: enemy.size,
                transform: `translate(${enemy.x - enemy.size / 2}px, ${enemy.y - enemy.size / 2}px)`,
              }}
            />
          ))}

          {projectiles.map((projectile) => (
            <div
              key={projectile.id}
              style={{
                ...styles.projectile,
                ...(projectile.owner === "enemy" ? styles.enemyProjectile : styles.playerProjectile),
                width: projectile.size,
                height: projectile.size,
                transform: `translate(${projectile.x - projectile.size / 2}px, ${projectile.y - projectile.size / 2}px)`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

const styles = {
  hud: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
    gap: 12,
    marginBottom: 14,
  },
  hudCard: {
    background: "rgba(9, 15, 30, 0.86)",
    border: "1px solid rgba(138, 170, 255, 0.18)",
    borderRadius: 14,
    padding: "10px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  hudLabel: {
    color: "#8ea4d9",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  },
  statusBar: {
    background: "rgba(16, 24, 47, 0.94)",
    border: "1px solid rgba(145, 177, 255, 0.15)",
    padding: "12px 14px",
    borderRadius: 14,
    marginBottom: 16,
    color: "#d7e2ff",
  },
  arena: {
    position: "relative",
    width: "100%",
    aspectRatio: `${ARENA_WIDTH} / ${ARENA_HEIGHT}`,
    background: "linear-gradient(180deg, #1a2946 0%, #10192c 100%)",
    border: "2px solid rgba(158, 182, 255, 0.2)",
    borderRadius: 22,
    overflow: "hidden",
    boxShadow: "0 22px 60px rgba(0, 0, 0, 0.35)",
    cursor: "crosshair",
  },
  centerLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    background: "rgba(255,255,255,0.09)",
  },
  player: {
    position: "absolute",
    borderRadius: "50%",
    background: "radial-gradient(circle at 30% 30%, #79c3ff, #3678ff 70%)",
    boxShadow: "0 0 18px rgba(54, 120, 255, 0.55)",
  },
  enemy: {
    position: "absolute",
    borderRadius: "50%",
    background: "radial-gradient(circle at 30% 30%, #ffae87, #ef4444 70%)",
    boxShadow: "0 0 16px rgba(239, 68, 68, 0.45)",
  },
  projectile: {
    position: "absolute",
    borderRadius: "50%",
  },
  playerProjectile: {
    background: "#ecfeff",
    boxShadow: "0 0 12px rgba(236, 254, 255, 0.8)",
  },
  enemyProjectile: {
    background: "#ffd0d0",
    boxShadow: "0 0 12px rgba(255, 146, 146, 0.72)",
  },
  overlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(3, 7, 18, 0.7)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
    padding: 20,
  },
  overlayCard: {
    background: "rgba(8, 15, 32, 0.96)",
    border: "1px solid rgba(147, 179, 255, 0.24)",
    borderRadius: 22,
    padding: "28px 24px",
    width: "100%",
    maxWidth: 520,
    textAlign: "center",
    boxShadow: "0 20px 55px rgba(0,0,0,0.35)",
  },
  overlayTitle: {
    marginTop: 0,
    marginBottom: 10,
    fontSize: "clamp(1.6rem, 3vw, 2.25rem)",
  },
  overlayText: {
    color: "#b9c7ea",
    marginBottom: 18,
  },
  mainButton: {
    border: 0,
    borderRadius: 999,
    padding: "12px 18px",
    fontWeight: 800,
    fontSize: 15,
    background: "linear-gradient(135deg, #6ea8ff, #835dff)",
    color: "white",
    cursor: "pointer",
  },
  upgradeGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
    marginTop: 12,
  },
  upgradeCard: {
    border: "1px solid rgba(142, 171, 255, 0.18)",
    borderRadius: 18,
    background: "rgba(18, 28, 52, 0.95)",
    padding: "18px 14px",
    color: "#eef4ff",
    display: "flex",
    flexDirection: "column",
    gap: 8,
    cursor: "pointer",
  },
  upgradeTitle: {
    fontSize: 17,
  },
  upgradeDescription: {
    color: "#9fb0d9",
    fontSize: 14,
  },
};
