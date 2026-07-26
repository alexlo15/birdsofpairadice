import { useEffect } from "react";
import { Link } from "react-router-dom";
import Nav from "../components/Nav";
import content from "../content.json";
import "./Arcade.css";

const { games, gamecenter, site } = content;

const GAMES = [
  { ...games.tictactoe, link: games.tictactoe.route },
  { ...games.mtg, link: games.mtg.route },
  { ...games.rivals, link: games.rivals.route },
  { ...games.dodgeball, link: games.dodgeball.route },
  { ...games.slimesports, link: games.slimesports.route },
  { ...games.arcade, link: games.arcade.route },
];

export default function Arcade() {
  useEffect(() => {
    document.title = `${gamecenter.title} — ${site.domain}`;
  }, []);
  return (
    <div className="arcade-page">
      <Nav />

      <section className="arcade-hero">
        <div className="arcade-hero-inner">
          <div className="arcade-badge">
            <a href="https://tracker.gg/marvel-rivals/profile/ign/Mista_Fantasti/overview">{gamecenter.badge}</a>
          </div>
          <h1 className="arcade-title">{gamecenter.title}</h1>
          <p className="arcade-sub">{gamecenter.tagline}</p>
          <div className="arcade-actions">
            <button
              className="btn-primary"
              onClick={() => document.getElementById("games").scrollIntoView({ behavior: "smooth" })}
            >
              {content.footer.getStartedArcadeLink}
            </button>
            {/* <a href={site.githubUrl} target="_blank" rel="noreferrer" className="btn-outline">
              {content.footer.githubLink}
            </a> */}
          </div>
        </div>
      </section>

      <section id="games" className="arcade-games">
        <div className="arcade-games-inner">
          {GAMES.map((g) => (
            <Link key={g.title} to={g.link} className="game-card">
              <div className="game-card-top">
                <span className="game-tag">{g.tag}</span>
              </div>
              <div className="game-emoji">{g.emoji}</div>
              <h2 className="game-title">{g.title}</h2>
              <p className="game-desc">{g.desc}</p>
              <div className="game-cta">
                {g.cta}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span className="footer-logo">{site.domain}</span>
        <p>{content.footer.built}</p>
        <div className="footer-links">
          <a href={site.portfolioUrl} target="_blank" rel="noreferrer">
            {content.footer.portfolioLink}
          </a>
        </div>
      </footer>
    </div>
  );
}
