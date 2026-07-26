import React, { useEffect, useMemo, useRef, useState } from "react";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import "./SlimeSports.css";

const WIDTH = 980;
const HEIGHT = 560;
const FLOOR_Y = 500;
const NET_WIDTH = 12;
const NET_HEIGHT = 110;
const SLIME_RADIUS = 42;
const BALL_RADIUS = 16;
const GRAVITY = 0.42;
const MOVE_SPEED = 5.2;
const JUMP_SPEED = -11.5;
const MAX_SCORE = 7;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const createSlime = (side, color) => ({
  x: side === "left" ? 210 : WIDTH - 210,
  y: FLOOR_Y - SLIME_RADIUS,
  vx: 0,
  vy: 0,
  radius: SLIME_RADIUS,
  color,
  side,
  grounded: true,
});

const createBall = (mode, servingSide = "left") => ({
  x: servingSide === "left" ? 270 : WIDTH - 270,
  y: 190,
  vx: servingSide === "left" ? 4.2 : -4.2,
  vy: -1.5,
  radius: BALL_RADIUS,
  mode,
});

const MODES = {
  soccer: {
    id: "soccer",
    title: "Slime Soccer",
    subtitle: "Heads, hops, and chaos.",
    ballLabel: "Ball",
    ballColor: "radial-gradient(circle at 35% 35%, #ffffff 0%, #e5e7eb 65%, #cbd5e1 100%)",
    arenaAccent: "#22c55e",
    rules: "Score by getting the ball into the other player's goal.",
  },
  basketball: {
    id: "basketball",
    title: "Slime Basketball",
    subtitle: "Arcade dunks with giant heads.",
    ballLabel: "Ball",
    ballColor: "radial-gradient(circle at 35% 35%, #fdba74 0%, #f97316 70%, #c2410c 100%)",
    arenaAccent: "#f97316",
    rules: "Score by dropping the ball into the other hoop.",
  },
};

function getGoalBounds(mode) {
  if (mode === "soccer") {
    return {
      left: { x: 0, y: FLOOR_Y - 88, width: 62, height: 88 },
      right: { x: WIDTH - 62, y: FLOOR_Y - 88, width: 62, height: 88 },
    };
  }

  return {
    left: { rimX: 134, rimY: 190, rimWidth: 70, rimThickness: 6, backboardX: 108, backboardY: 130, backboardWidth: 8, backboardHeight: 110 },
    right: { rimX: WIDTH - 204, rimY: 190, rimWidth: 70, rimThickness: 6, backboardX: WIDTH - 116, backboardY: 130, backboardWidth: 8, backboardHeight: 110 },
  };
}

function ballHitsSlime(ball, slime) {
  const dx = ball.x - slime.x;
  const dy = ball.y - slime.y;
  const dist = Math.hypot(dx, dy);
  return dist < ball.radius + slime.radius;
}

function resolveBallSlimeCollision(ball, slime) {
  const dx = ball.x - slime.x;
  const dy = ball.y - slime.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const overlap = ball.radius + slime.radius - dist;

  if (overlap <= 0) return ball;

  const nx = dx / dist;
  const ny = dy / dist;
  const pushedX = ball.x + nx * overlap;
  const pushedY = ball.y + ny * overlap;
  const relativeVx = ball.vx - slime.vx;
  const relativeVy = ball.vy - slime.vy;
  const impact = relativeVx * nx + relativeVy * ny;
  const bounce = Math.max(5.5, impact * -1.05 + 5.5);

  return {
    ...ball,
    x: pushedX,
    y: pushedY,
    vx: ball.vx + nx * bounce + slime.vx * 0.35,
    vy: ball.vy + ny * bounce + slime.vy * 0.35,
  };
}

function ballInsideRect(ball, rect) {
  return (
    ball.x + ball.radius > rect.x &&
    ball.x - ball.radius < rect.x + rect.width &&
    ball.y + ball.radius > rect.y &&
    ball.y - ball.radius < rect.y + rect.height
  );
}

export default function SlimeSports() {
  const [mode, setMode] = useState("soccer");
  const [leftScore, setLeftScore] = useState(0);
  const [rightScore, setRightScore] = useState(0);
  const [status, setStatus] = useState("Pick a mode and start the match.");
  const [matchState, setMatchState] = useState("menu"); // menu | playing | goal | gameover
  const [servingSide, setServingSide] = useState("left");
  const [leftSlime, setLeftSlime] = useState(() => createSlime("left", "linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)"));
  const [rightSlime, setRightSlime] = useState(() => createSlime("right", "linear-gradient(180deg, #f87171 0%, #dc2626 100%)"));
  const [ball, setBall] = useState(() => createBall("soccer", "left"));

  const leftRef = useRef(leftSlime);
  const rightRef = useRef(rightSlime);
  const ballRef = useRef(ball);
  const keysRef = useRef({});
  const animationRef = useRef(0);
  const freezeTimerRef = useRef(null);

  useEffect(() => { leftRef.current = leftSlime; }, [leftSlime]);
  useEffect(() => { rightRef.current = rightSlime; }, [rightSlime]);
  useEffect(() => { ballRef.current = ball; }, [ball]);

  const modeConfig = MODES[mode];
  const goals = useMemo(() => getGoalBounds(mode), [mode]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      keysRef.current[key] = true;
      if (["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w"].includes(key) || event.key === " ") {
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

  useEffect(() => {
    return () => {
      if (freezeTimerRef.current) {
        window.clearTimeout(freezeTimerRef.current);
      }
    };
  }, []);

  const resetPositions = (nextServingSide = servingSide, nextMode = mode) => {
    setLeftSlime(createSlime("left", "linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)"));
    setRightSlime(createSlime("right", "linear-gradient(180deg, #f87171 0%, #dc2626 100%)"));
    setBall(createBall(nextMode, nextServingSide));
  };

  const startMatch = (selectedMode = mode) => {
    if (freezeTimerRef.current) {
      window.clearTimeout(freezeTimerRef.current);
      freezeTimerRef.current = null;
    }
    setMode(selectedMode);
    setLeftScore(0);
    setRightScore(0);
    setServingSide("left");
    resetPositions("left", selectedMode);
    setStatus(`${MODES[selectedMode].title} · First to ${MAX_SCORE}`);
    setMatchState("playing");
  };

  const awardPoint = (side) => {
    setMatchState("goal");
    setStatus(side === "left" ? "Blue scores!" : "Red scores!");

    if (side === "left") {
      setLeftScore((prev) => {
        const next = prev + 1;
        if (next >= MAX_SCORE) {
          setStatus("Blue wins the match!");
          setMatchState("gameover");
          return next;
        }
        return next;
      });
      setServingSide("right");
      freezeTimerRef.current = window.setTimeout(() => {
        resetPositions("right", mode);
        setStatus(`${modeConfig.title} · Red serves.`);
        setMatchState("playing");
      }, 1050);
    } else {
      setRightScore((prev) => {
        const next = prev + 1;
        if (next >= MAX_SCORE) {
          setStatus("Red wins the match!");
          setMatchState("gameover");
          return next;
        }
        return next;
      });
      setServingSide("left");
      freezeTimerRef.current = window.setTimeout(() => {
        resetPositions("left", mode);
        setStatus(`${modeConfig.title} · Blue serves.`);
        setMatchState("playing");
      }, 1050);
    }
  };

  useEffect(() => {
    if (matchState !== "playing") return undefined;

    const tick = () => {
      const keys = keysRef.current;
      const currentLeft = leftRef.current;
      const currentRight = rightRef.current;
      const currentBall = ballRef.current;

      let nextLeft = { ...currentLeft };
      let nextRight = { ...currentRight };
      let nextBall = { ...currentBall };

      if (keys["a"]) nextLeft.vx = -MOVE_SPEED;
      else if (keys["d"]) nextLeft.vx = MOVE_SPEED;
      else nextLeft.vx *= 0.72;

      if ((keys["w"] || keys[" "]) && nextLeft.grounded) {
        nextLeft.vy = JUMP_SPEED;
        nextLeft.grounded = false;
      }

      if (keys["arrowleft"]) nextRight.vx = -MOVE_SPEED;
      else if (keys["arrowright"]) nextRight.vx = MOVE_SPEED;
      else nextRight.vx *= 0.72;

      if (keys["arrowup"] && nextRight.grounded) {
        nextRight.vy = JUMP_SPEED;
        nextRight.grounded = false;
      }

      nextLeft.vy += GRAVITY;
      nextRight.vy += GRAVITY;

      nextLeft.x = clamp(nextLeft.x + nextLeft.vx, nextLeft.radius, WIDTH / 2 - NET_WIDTH - nextLeft.radius);
      nextRight.x = clamp(nextRight.x + nextRight.vx, WIDTH / 2 + NET_WIDTH + nextRight.radius, WIDTH - nextRight.radius);

      nextLeft.y += nextLeft.vy;
      nextRight.y += nextRight.vy;

      if (nextLeft.y >= FLOOR_Y - nextLeft.radius) {
        nextLeft.y = FLOOR_Y - nextLeft.radius;
        nextLeft.vy = 0;
        nextLeft.grounded = true;
      }
      if (nextRight.y >= FLOOR_Y - nextRight.radius) {
        nextRight.y = FLOOR_Y - nextRight.radius;
        nextRight.vy = 0;
        nextRight.grounded = true;
      }

      nextBall.vy += GRAVITY * 0.9;
      nextBall.x += nextBall.vx;
      nextBall.y += nextBall.vy;

      if (nextBall.x <= nextBall.radius) {
        nextBall.x = nextBall.radius;
        nextBall.vx *= -0.94;
      }
      if (nextBall.x >= WIDTH - nextBall.radius) {
        nextBall.x = WIDTH - nextBall.radius;
        nextBall.vx *= -0.94;
      }
      if (nextBall.y <= nextBall.radius) {
        nextBall.y = nextBall.radius;
        nextBall.vy *= -0.94;
      }

      const netRect = { x: WIDTH / 2 - NET_WIDTH / 2, y: FLOOR_Y - NET_HEIGHT, width: NET_WIDTH, height: NET_HEIGHT };
      if (ballInsideRect(nextBall, netRect)) {
        if (nextBall.x < WIDTH / 2) nextBall.x = netRect.x - nextBall.radius;
        else nextBall.x = netRect.x + netRect.width + nextBall.radius;
        nextBall.vx *= -0.96;
      }

      if (ballHitsSlime(nextBall, nextLeft)) {
        nextBall = resolveBallSlimeCollision(nextBall, nextLeft);
      }
      if (ballHitsSlime(nextBall, nextRight)) {
        nextBall = resolveBallSlimeCollision(nextBall, nextRight);
      }

      if (mode === "soccer") {
        if (nextBall.y + nextBall.radius >= FLOOR_Y) {
          const leftGoal = goals.left;
          const rightGoal = goals.right;

          if (nextBall.x - nextBall.radius <= leftGoal.x + leftGoal.width && nextBall.y + nextBall.radius >= leftGoal.y) {
            awardPoint("right");
            setLeftSlime(nextLeft);
            setRightSlime(nextRight);
            setBall(nextBall);
            return;
          }
          if (nextBall.x + nextBall.radius >= rightGoal.x && nextBall.y + nextBall.radius >= rightGoal.y) {
            awardPoint("left");
            setLeftSlime(nextLeft);
            setRightSlime(nextRight);
            setBall(nextBall);
            return;
          }

          nextBall.y = FLOOR_Y - nextBall.radius;
          nextBall.vy *= -0.82;
          nextBall.vx *= 0.985;
          if (Math.abs(nextBall.vy) < 1.2) nextBall.vy = -1.2;
        }
      } else {
        const leftHoop = goals.left;
        const rightHoop = goals.right;

        const leftBackboard = {
          x: leftHoop.backboardX,
          y: leftHoop.backboardY,
          width: leftHoop.backboardWidth,
          height: leftHoop.backboardHeight,
        };
        const rightBackboard = {
          x: rightHoop.backboardX,
          y: rightHoop.backboardY,
          width: rightHoop.backboardWidth,
          height: rightHoop.backboardHeight,
        };

        if (ballInsideRect(nextBall, leftBackboard)) {
          nextBall.x = leftBackboard.x + leftBackboard.width + nextBall.radius;
          nextBall.vx = Math.abs(nextBall.vx) + 0.6;
        }
        if (ballInsideRect(nextBall, rightBackboard)) {
          nextBall.x = rightBackboard.x - nextBall.radius;
          nextBall.vx = -Math.abs(nextBall.vx) - 0.6;
        }

        const clearsLeftRim =
          nextBall.x > leftHoop.rimX &&
          nextBall.x < leftHoop.rimX + leftHoop.rimWidth &&
          nextBall.y - nextBall.radius < leftHoop.rimY + 10 &&
          nextBall.y + nextBall.radius > leftHoop.rimY &&
          nextBall.vy > 0;

        const clearsRightRim =
          nextBall.x > rightHoop.rimX &&
          nextBall.x < rightHoop.rimX + rightHoop.rimWidth &&
          nextBall.y - nextBall.radius < rightHoop.rimY + 10 &&
          nextBall.y + nextBall.radius > rightHoop.rimY &&
          nextBall.vy > 0;

        if (clearsLeftRim) {
          awardPoint("right");
          setLeftSlime(nextLeft);
          setRightSlime(nextRight);
          setBall(nextBall);
          return;
        }
        if (clearsRightRim) {
          awardPoint("left");
          setLeftSlime(nextLeft);
          setRightSlime(nextRight);
          setBall(nextBall);
          return;
        }

        if (nextBall.y + nextBall.radius >= FLOOR_Y) {
          nextBall.y = FLOOR_Y - nextBall.radius;
          nextBall.vy *= -0.8;
          nextBall.vx *= 0.985;
          if (Math.abs(nextBall.vy) < 1.3) nextBall.vy = -1.3;
        }
      }

      setLeftSlime(nextLeft);
      setRightSlime(nextRight);
      setBall(nextBall);
      animationRef.current = requestAnimationFrame(tick);
    };

    animationRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationRef.current);
  }, [goals, matchState, mode, modeConfig.title]);

  return (
    <div className="slimesports-page">
      <GameHeader
        title={content.games.slimesports.title}
        subtitle={content.games.slimesports.headerSub}
        backTo="/arcade"
        backLabel={content.nav.backArcade}
      >
        <div style={styles.modeRow}>
          {Object.values(MODES).map((entry) => (
            <button
              key={entry.id}
              style={{
                ...styles.modeButton,
                ...(mode === entry.id ? styles.modeButtonActive : {}),
              }}
              onClick={() => {
                setMode(entry.id);
                setMatchState("menu");
                setStatus(`${entry.title} selected.`);
                setLeftScore(0);
                setRightScore(0);
                setServingSide("left");
                resetPositions("left", entry.id);
              }}
            >
              {entry.title}
            </button>
          ))}
        </div>
      </GameHeader>
      <div className="slimesports-shell">
        <div style={styles.scoreBar}>
          <div style={styles.scoreBox}><span>Blue</span><strong>{leftScore}</strong></div>
          <div style={styles.centerInfo}>
            <strong>{modeConfig.title}</strong>
            <span>{modeConfig.rules}</span>
          </div>
          <div style={styles.scoreBox}><span>Red</span><strong>{rightScore}</strong></div>
        </div>

        <div style={{ ...styles.statusBar, borderColor: modeConfig.arenaAccent }}>{status}</div>

        <div style={styles.arena}>
          <div style={styles.sky} />
          <div style={{ ...styles.sunGlow, boxShadow: `0 0 120px ${modeConfig.arenaAccent}33` }} />
          <div style={styles.crowd} />
          <div style={styles.floor} />
          <div style={styles.centerLine} />
          <div style={styles.net} />

          {mode === "soccer" ? (
            <>
              <div style={{ ...styles.goal, left: 0 }} />
              <div style={{ ...styles.goal, right: 0, left: "auto" }} />
            </>
          ) : (
            <>
              <div style={{ ...styles.backboard, left: 108 }} />
              <div style={{ ...styles.rim, left: 134 }} />
              <div style={{ ...styles.backboard, right: 108, left: "auto" }} />
              <div style={{ ...styles.rim, right: 134, left: "auto" }} />
            </>
          )}

          <div style={{ ...styles.shadow, transform: `translate(${leftSlime.x - 40}px, ${FLOOR_Y - 6}px)` }} />
          <div style={{ ...styles.shadow, transform: `translate(${rightSlime.x - 40}px, ${FLOOR_Y - 6}px)` }} />

          <div style={{ ...styles.slime, background: leftSlime.color, transform: `translate(${leftSlime.x - leftSlime.radius}px, ${leftSlime.y - leftSlime.radius}px)` }}>
            <div style={{ ...styles.eye, left: 22 }} />
            <div style={{ ...styles.eye, left: 42 }} />
          </div>

          <div style={{ ...styles.slime, background: rightSlime.color, transform: `translate(${rightSlime.x - rightSlime.radius}px, ${rightSlime.y - rightSlime.radius}px)` }}>
            <div style={{ ...styles.eye, left: 22 }} />
            <div style={{ ...styles.eye, left: 42 }} />
          </div>

          <div
            style={{
              ...styles.ball,
              background: modeConfig.ballColor,
              transform: `translate(${ball.x - ball.radius}px, ${ball.y - ball.radius}px)`,
            }}
          />

          {matchState === "menu" && (
            <div style={styles.overlay}>
              <div style={styles.overlayCard}>
                <h2 style={styles.overlayTitle}>{modeConfig.title}</h2>
                <p style={styles.overlayText}>{modeConfig.subtitle}</p>
                <p style={styles.overlayText}>Blue: A / D / W or Space &nbsp;·&nbsp; Red: ← / → / ↑</p>
                <button style={styles.mainButton} onClick={() => startMatch(mode)}>Start Match</button>
              </div>
            </div>
          )}

          {matchState === "gameover" && (
            <div style={styles.overlay}>
              <div style={styles.overlayCard}>
                <h2 style={styles.overlayTitle}>{leftScore > rightScore ? "Blue Wins" : "Red Wins"}</h2>
                <p style={styles.overlayText}>Final score: {leftScore} - {rightScore}</p>
                <button style={styles.mainButton} onClick={() => startMatch(mode)}>Play Again</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  modeRow: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },
  modeButton: {
    border: "1px solid rgba(160, 188, 255, 0.18)",
    background: "rgba(10, 16, 30, 0.9)",
    color: "#eef4ff",
    borderRadius: 999,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },
  modeButtonActive: {
    background: "linear-gradient(135deg, #6ea8ff, #835dff)",
    borderColor: "transparent",
  },
  scoreBar: {
    display: "grid",
    gridTemplateColumns: "140px 1fr 140px",
    gap: 14,
    alignItems: "stretch",
    marginBottom: 12,
  },
  scoreBox: {
    background: "rgba(10, 16, 30, 0.9)",
    border: "1px solid rgba(160, 188, 255, 0.16)",
    borderRadius: 16,
    padding: "12px 14px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 22,
  },
  centerInfo: {
    background: "rgba(10, 16, 30, 0.9)",
    border: "1px solid rgba(160, 188, 255, 0.16)",
    borderRadius: 16,
    padding: "12px 16px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 4,
  },
  statusBar: {
    background: "rgba(10, 16, 30, 0.9)",
    border: "1px solid",
    borderRadius: 14,
    padding: "12px 14px",
    marginBottom: 16,
  },
  arena: {
    position: "relative",
    width: "100%",
    aspectRatio: `${WIDTH} / ${HEIGHT}`,
    borderRadius: 24,
    overflow: "hidden",
    border: "1px solid rgba(160, 188, 255, 0.16)",
    boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
    background: "linear-gradient(180deg, #7dd3fc 0%, #38bdf8 38%, #1e293b 100%)",
  },
  sky: {
    position: "absolute",
    inset: 0,
    background: "linear-gradient(180deg, rgba(255,255,255,0.12), transparent 38%)",
  },
  sunGlow: {
    position: "absolute",
    width: 90,
    height: 90,
    borderRadius: "50%",
    top: 36,
    right: 56,
    background: "rgba(255,255,255,0.26)",
  },
  crowd: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 120,
    height: 70,
    background: "repeating-linear-gradient(90deg, #111827 0px, #111827 8px, #1f2937 8px, #1f2937 18px)",
    opacity: 0.86,
  },
  floor: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
    background: "linear-gradient(180deg, #16a34a 0%, #166534 100%)",
  },
  centerLine: {
    position: "absolute",
    left: "50%",
    transform: "translateX(-50%)",
    bottom: 0,
    width: 4,
    height: 120,
    background: "rgba(255,255,255,0.75)",
  },
  net: {
    position: "absolute",
    left: `calc(50% - ${NET_WIDTH / 2}px)`,
    bottom: 120,
    width: NET_WIDTH,
    height: NET_HEIGHT,
    background: "repeating-linear-gradient(180deg, #dbeafe 0px, #dbeafe 6px, #bfdbfe 6px, #bfdbfe 12px)",
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  goal: {
    position: "absolute",
    bottom: 120,
    width: 62,
    height: 88,
    border: "6px solid rgba(255,255,255,0.92)",
    borderBottom: "none",
    background: "rgba(255,255,255,0.1)",
  },
  backboard: {
    position: "absolute",
    top: 130,
    width: 8,
    height: 110,
    background: "#e2e8f0",
  },
  rim: {
    position: "absolute",
    top: 190,
    width: 70,
    height: 6,
    background: "#ea580c",
    borderRadius: 999,
  },
  shadow: {
    position: "absolute",
    width: 80,
    height: 18,
    borderRadius: "50%",
    background: "rgba(0,0,0,0.22)",
    filter: "blur(2px)",
  },
  slime: {
    position: "absolute",
    width: SLIME_RADIUS * 2,
    height: SLIME_RADIUS * 2,
    borderRadius: `${SLIME_RADIUS}px ${SLIME_RADIUS}px 14px 14px`,
    overflow: "hidden",
    boxShadow: "inset 0 -10px 0 rgba(0,0,0,0.1), 0 16px 20px rgba(0,0,0,0.18)",
  },
  eye: {
    position: "absolute",
    top: 24,
    width: 10,
    height: 16,
    borderRadius: 999,
    background: "#fff",
    boxShadow: "0 0 0 3px rgba(0,0,0,0.12)",
  },
  ball: {
    position: "absolute",
    width: BALL_RADIUS * 2,
    height: BALL_RADIUS * 2,
    borderRadius: "50%",
    boxShadow: "0 10px 18px rgba(0,0,0,0.18)",
  },
  overlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(3, 7, 18, 0.54)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
    padding: 20,
  },
  overlayCard: {
    width: "100%",
    maxWidth: 520,
    background: "rgba(8, 14, 28, 0.95)",
    border: "1px solid rgba(160, 188, 255, 0.2)",
    borderRadius: 22,
    padding: "28px 24px",
    textAlign: "center",
    boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
  },
  overlayTitle: {
    margin: "0 0 10px",
    fontSize: "clamp(1.6rem, 3vw, 2.3rem)",
  },
  overlayText: {
    margin: "0 0 12px",
    color: "#b7c4e1",
  },
  mainButton: {
    border: 0,
    borderRadius: 999,
    padding: "12px 18px",
    fontWeight: 800,
    background: "linear-gradient(135deg, #6ea8ff, #835dff)",
    color: "white",
    cursor: "pointer",
  },
};
