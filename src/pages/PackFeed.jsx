import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import "./PackFeed.css";

const SET_ACCENTS = {
  ema: "#8B5CF6",
  "2x2": "#F59E0B",
  fin: "#10B981",
};

function timeAgo(isoString) {
  const secs = Math.floor((Date.now() - new Date(isoString)) / 1000);
  if (secs < 60) return "just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  if (secs < 86400 * 7) return `${Math.floor(secs / 86400)}d ago`;
  return new Date(isoString).toLocaleDateString();
}

function getSessionId() {
  let id = localStorage.getItem("mtg_session_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("mtg_session_id", id);
  }
  return id;
}

function getLikedSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem("mtg_liked_packs") ?? "[]"));
  } catch {
    return new Set();
  }
}

function saveLikedSet(set) {
  localStorage.setItem("mtg_liked_packs", JSON.stringify([...set]));
}

const RARITY_ORDER = { mythic: 0, rare: 1, uncommon: 2, common: 3 };

function topCards(cards, n = 4) {
  return [...cards]
    .sort((a, b) => {
      const priceDiff = (b.price ?? 0) - (a.price ?? 0);
      if (priceDiff !== 0) return priceDiff;
      return (RARITY_ORDER[a.rarity] ?? 4) - (RARITY_ORDER[b.rarity] ?? 4);
    })
    .slice(0, n);
}

const PAGE_SIZE = 20;

export default function PackFeed() {
  useEffect(() => {
    document.title = "Pack Feed — birdsofp.com";
  }, []);

  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [sortBy, setSortBy] = useState("newest"); // "newest" | "top"
  const [likedIds, setLikedIds] = useState(getLikedSet);
  const sessionId = getSessionId();

  const fetchPacks = useCallback(
    async (offset = 0, reset = false) => {
      setLoading(true);
      const order =
        sortBy === "top"
          ? { column: "likes", ascending: false }
          : { column: "shared_at", ascending: false };

      const { data, error } = await supabase
        .from("shared_packs")
        .select("id, session_id, display_name, set_code, set_name, pack_value, cards, message, likes, shared_at")
        .order(order.column, { ascending: order.ascending })
        .range(offset, offset + PAGE_SIZE - 1);

      setLoading(false);
      if (error) { console.warn(error); return; }

      setPacks((prev) => (reset ? data : [...prev, ...data]));
      setHasMore((data?.length ?? 0) === PAGE_SIZE);
    },
    [sortBy]
  );

  useEffect(() => {
    setPacks([]);
    fetchPacks(0, true);
  }, [fetchPacks]);

  async function toggleLike(packId) {
    const already = likedIds.has(packId);
    const next = new Set(likedIds);

    if (already) {
      next.delete(packId);
      setLikedIds(next);
      saveLikedSet(next);
      setPacks((prev) =>
        prev.map((p) => (p.id === packId ? { ...p, likes: Math.max(0, p.likes - 1) } : p))
      );
      await supabase
        .from("pack_likes")
        .delete()
        .eq("shared_pack_id", packId)
        .eq("session_id", sessionId);
    } else {
      next.add(packId);
      setLikedIds(next);
      saveLikedSet(next);
      setPacks((prev) =>
        prev.map((p) => (p.id === packId ? { ...p, likes: p.likes + 1 } : p))
      );
      await supabase
        .from("pack_likes")
        .insert({ shared_pack_id: packId, session_id: sessionId });
    }
  }

  return (
    <div className="feed-page">
      {/* Header */}
      <GameHeader
        title="Pack Feed"
        subtitle="See what everyone's pulling"
        backTo="/mtg"
        backLabel={content.nav.backHome}
      >
        <div className="feed-sort">
          <button
            className={`sort-btn ${sortBy === "newest" ? "active" : ""}`}
            onClick={() => setSortBy("newest")}
          >
            New
          </button>
          <button
            className={`sort-btn ${sortBy === "top" ? "active" : ""}`}
            onClick={() => setSortBy("top")}
          >
            Top
          </button>
        </div>
      </GameHeader>

      <main className="feed-main">
        {packs.length === 0 && !loading && (
          <div className="feed-empty">
            <div className="feed-empty-icon">🃏</div>
            <p>No packs shared yet.</p>
            <Link to="/mtg" className="feed-empty-cta">Open some packs →</Link>
          </div>
        )}

        <div className="feed-grid">
          {packs.map((sp) => {
            const cards = sp.cards ?? [];
            const highlights = topCards(cards, 4);
            const accent = SET_ACCENTS[sp.set_code] ?? "#8B5CF6";
            const liked = likedIds.has(sp.id);

            return (
              <article key={sp.id} className="feed-card">
                {/* Card header */}
                <div className="feed-card-head">
                  <div className="feed-avatar" style={{ background: accent }}>
                    {(sp.display_name ?? "A")[0].toUpperCase()}
                  </div>
                  <div className="feed-card-meta">
                    <span className="feed-name">{sp.display_name ?? "Anonymous"}</span>
                    <span className="feed-time">{timeAgo(sp.shared_at)}</span>
                  </div>
                  <span className="feed-set-badge" style={{ color: accent }}>
                    {sp.set_name}
                  </span>
                </div>

                {/* Card images */}
                <div className="feed-card-images">
                  {highlights.map((card, i) => (
                    <a
                      key={`${card.name}-${i}`}
                      href={card.uri}
                      target="_blank"
                      rel="noreferrer"
                      className={`feed-thumb rarity-${card.rarity} ${card.foil ? "foil" : ""}`}
                      title={`${card.name}${card.price != null ? ` — $${card.price.toFixed(2)}` : ""}`}
                    >
                      <img src={card.image} alt={card.name} loading="lazy" />
                      {card.foil && <span className="feed-foil-badge">✦</span>}
                    </a>
                  ))}
                </div>

                {/* Pack value */}
                <div className="feed-card-value">
                  <span className="feed-value-num" style={{ color: accent }}>
                    ${parseFloat(sp.pack_value).toFixed(2)}
                  </span>
                  <span className="feed-value-label">pack value · {cards.length} cards</span>
                </div>

                {/* Top card names */}
                <div className="feed-card-hits">
                  {highlights.map((card, i) => (
                    <span key={`${card.name}-${i}`} className={`feed-hit rarity-${card.rarity}`}>
                      {card.name}{card.foil ? " ✦" : ""}
                      {card.price != null && (
                        <span className="feed-hit-price">${card.price.toFixed(2)}</span>
                      )}
                    </span>
                  ))}
                </div>

                {/* Optional message */}
                {sp.message && (
                  <p className="feed-message">"{sp.message}"</p>
                )}

                {/* Footer */}
                <div className="feed-card-foot">
                  <button
                    className={`like-btn ${liked ? "liked" : ""}`}
                    onClick={() => toggleLike(sp.id)}
                    aria-label={liked ? "Unlike" : "Like"}
                  >
                    <span className="like-icon">{liked ? "❤️" : "🤍"}</span>
                    <span className="like-count">{sp.likes}</span>
                  </button>
                  <a
                    href="/mtg"
                    className="feed-open-link"
                    style={{ color: accent }}
                  >
                    Open {sp.set_name} →
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {loading && (
          <div className="feed-loading">
            <div className="feed-spinner" />
          </div>
        )}

        {!loading && hasMore && (
          <button
            className="feed-load-more"
            onClick={() => fetchPacks(packs.length)}
          >
            Load more
          </button>
        )}
      </main>
    </div>
  );
}
