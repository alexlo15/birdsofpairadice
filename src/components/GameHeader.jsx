import { Link } from "react-router-dom";
import "./GameHeader.css";

/**
 * Shared sticky header for all game pages.
 *
 * Props:
 *   title      — bold uppercase title (required)
 *   subtitle   — small muted line below title (optional)
 *   backTo     — route for back link, default "/"
 *   backLabel  — text for back link, default "← Home"
 *   children   — optional right-side slot (search bar, feed link, etc.)
 */
export default function GameHeader({
  title,
  subtitle,
  backTo = "/",
  backLabel = "← Home",
  children,
}) {
  return (
    <header className="game-header">
      <Link to={backTo} className="game-header-back">
        {backLabel}
      </Link>

      <div className="game-header-brand">
        <span className="game-header-title">{title}</span>
        {subtitle && <span className="game-header-sub">{subtitle}</span>}
      </div>

      {children && (
        <div className="game-header-actions">{children}</div>
      )}
    </header>
  );
}
