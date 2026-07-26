import { useEffect } from "react";
import { Link } from "react-router-dom";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import "./ArcadeGame.css";

const CABINETS = [
  { id: "dodgeball",   label: "Dodgeball",    route: "/dodgeball",   color: "#6ea8ff", col: 1, row: 2 },
  { id: "slimesports", label: "Slime Sports",  route: "/slimesports", color: "#22d47a", col: 3, row: 2 },
  { id: "tictactoe",   label: "Tic-Tac-Toe",   route: "/game",        color: "#f97316", col: 2, row: 1 },
  { id: "mtg",         label: "MTG Simulator", route: "/mtg",         color: "#a78bfa", col: 4, row: 1 },
];

export default function ArcadeGame() {
  useEffect(() => {
    document.title = "The Arcade — birdsofp.com";
  }, []);

  return (
    <div className="arcade-game-page">
      <GameHeader
        title={content.games.arcade.title}
        subtitle={content.games.arcade.headerSub}
        backLabel={content.nav.backHome}
      />

      <div className="arcade-game-world">
        {/* Grid floor */}
        <div className="arcade-floor" aria-hidden="true" />

        {/* Coming soon overlay */}
        <div className="arcade-coming-soon">
          <div className="arcade-cs-card">
            <span className="arcade-cs-icon">🕹️</span>
            <h2>Arcade World</h2>
            <p>
              A top-down world is coming. Walk between cabinets with WASD and press{" "}
              <kbd>Enter</kbd> to play any game.
            </p>
            <div className="arcade-cs-games">
              {CABINETS.map((cab) => (
                <Link
                  key={cab.id}
                  to={cab.route}
                  className="arcade-cs-link"
                  style={{ "--cab-color": cab.color }}
                >
                  <span className="arcade-cs-dot" />
                  {cab.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Decorative cabinet silhouettes */}
        {CABINETS.map((cab) => (
          <Link
            key={cab.id}
            to={cab.route}
            className="cabinet-silhouette"
            style={{
              "--cab-color": cab.color,
              gridColumn: cab.col,
              gridRow: cab.row,
            }}
            title={`Play ${cab.label}`}
          >
            <div className="cabinet-body">
              <div className="cabinet-screen" />
              <div className="cabinet-controls" />
            </div>
            <span className="cabinet-label">{cab.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
