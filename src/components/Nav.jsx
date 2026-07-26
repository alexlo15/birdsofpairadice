import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import iconImg from "../assets/icon_trans.png";
import "./Nav.css";

export default function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, profile, openAuthModal, signOut } = useAuth();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const close = () => setMenuOpen(false);
  const a = (path) => (pathname === path ? " nav-link--active" : "");

  const avatarLabel = profile?.username?.[0]?.toUpperCase() ?? user?.email?.[0]?.toUpperCase() ?? "?";

  return (
    <>
      <nav className={`nav${scrolled ? " nav--scrolled" : ""}`}>
        <Link to="/" className="nav-logo">
          <img src={iconImg} alt="Logo" className="nav-logo-img" />
        </Link>

        <div className="nav-desktop">
          <Link to="/arcade" className={`nav-link${a("/arcade")}`}>
            Arcade
          </Link>
          <Link to="/mtg" className={`nav-link${a("/mtg")}`}>
            Crack Packs
          </Link>

          {user ? (
            <div className="nav-avatar-wrap" ref={dropdownRef}>
              <button className="nav-avatar" onClick={() => setDropdownOpen((o) => !o)} aria-label="Account menu">
                {avatarLabel}
              </button>
              {dropdownOpen && (
                <div className="nav-dropdown">
                  <p className="nav-dropdown-email">{user.email}</p>
                  <div className="nav-dropdown-divider" />
                  <button
                    className="nav-dropdown-item nav-dropdown-item--danger"
                    onClick={() => {
                      signOut();
                      setDropdownOpen(false);
                    }}
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="nav-signin" onClick={openAuthModal}>
              Sign In
            </button>
          )}
        </div>

        <button className={`hamburger${menuOpen ? " hamburger--open" : ""}`} onClick={() => setMenuOpen((o) => !o)} aria-label="Toggle menu">
          <span />
          <span />
          <span />
        </button>
      </nav>

      {createPortal(
        <>
          <div className={`mobile-menu${menuOpen ? " mobile-menu--open" : ""}`}>
            <div className="mobile-menu-inner">
              <Link to="/arcade" className={`nav-link${a("/arcade")}`}>
                Arcade
              </Link>
              <Link to="/mtg" className={`nav-link${a("/mtg")}`}>
                Crack Packs
              </Link>
              <div className="mob-auth">
                {user ? (
                  <button
                    className="mob-signout"
                    onClick={() => {
                      signOut();
                      close();
                    }}
                  >
                    Sign Out ({user.email})
                  </button>
                ) : (
                  <button
                    className="mob-signin"
                    onClick={() => {
                      openAuthModal();
                      close();
                    }}
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>
          </div>
          {menuOpen && <div className="overlay" onClick={close} />}
        </>,
        document.body,
      )}
    </>
  );
}
