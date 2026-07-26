import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import "./MtgSimulator.css";

// ── Set configs ──────────────────────────────────────────────────────────────
const SETS = {
  ema: {
    name: "Eternal Masters",
    subtitle: "2016 · Booster Pack",
    code: "ema",
    accent: "#8B5CF6",
    bg: "linear-gradient(135deg, #1e1b4b 0%, #312e81 60%, #1e1b4b 100%)",
    description:
      "Force of Will, Wasteland, Jace the Mind Sculptor. The crown jewels of eternal formats, all in one set.",
    slots: [
      { rarities: ["rare", "mythic"], count: 1, mythicRate: 1 / 8 },
      { rarities: ["uncommon"], count: 3 },
      { rarities: ["common"], count: 10 },
      { foil: true, foilRareRate: 1 / 30, mythicRate: 1 / 8 },
    ],
  },
  "2x2": {
    name: "Double Masters 2022",
    subtitle: "2022 · Booster Pack",
    code: "2x2",
    accent: "#F59E0B",
    bg: "linear-gradient(135deg, #1c1917 0%, #431407 60%, #1c1917 100%)",
    description:
      "Dockside Extortionist, Imperial Seal, Wrenn and Six. Double the rares, double the heartbreak.",
    slots: [
      { rarities: ["rare", "mythic"], count: 2, mythicRate: 1 / 8 },
      { rarities: ["uncommon"], count: 3 },
      { rarities: ["common"], count: 8 },
      { foil: true, foilRareRate: 1 / 24, mythicRate: 1 / 8 },
      { foil: true, foilRareRate: 1 / 24, mythicRate: 1 / 8 },
    ],
  },
  fin: {
    name: "Final Fantasy",
    subtitle: "2025 · Collector Booster",
    code: "fin",
    accent: "#10B981",
    bg: "linear-gradient(135deg, #022c22 0%, #0c4a6e 60%, #022c22 100%)",
    description:
      "Universes Beyond meets the iconic JRPG series. All collector-grade cards with premium art.",
    isCollector: true,
    slots: [
      { rarities: ["rare", "mythic"], count: 5, mythicRate: 1 / 4 },
      { rarities: ["uncommon"], count: 4 },
      { rarities: ["common"], count: 4 },
      { foil: true, foilRareRate: 1 / 20, mythicRate: 1 / 6 },
      { foil: true, foilRareRate: 1 / 20, mythicRate: 1 / 6 },
    ],
  },
};

// ── Scryfall helpers ─────────────────────────────────────────────────────────
const cardCache = {};

async function fetchAllCards(setCode) {
  if (cardCache[setCode]) return cardCache[setCode];

  const all = [];
  let url = `https://api.scryfall.com/cards/search?q=set:${setCode}+game:paper&order=name&unique=cards`;

  while (url) {
    await new Promise((r) => setTimeout(r, 110));
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Scryfall returned ${res.status}`);
    const data = await res.json();
    all.push(...data.data);
    url = data.has_more ? data.next_page : null;
  }

  const byRarity = { common: [], uncommon: [], rare: [], mythic: [] };
  for (const card of all) {
    const r = card.rarity;
    if (!(r in byRarity)) continue;
    const img =
      card.image_uris?.normal ?? card.card_faces?.[0]?.image_uris?.normal;
    if (!img) continue;
    byRarity[r].push(card);
  }

  cardCache[setCode] = byRarity;
  return byRarity;
}

function pick(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickFoilRarity(byRarity, slot) {
  if (Math.random() < slot.foilRareRate) {
    const isMythic =
      byRarity.mythic.length > 0 &&
      Math.random() < (slot.mythicRate ?? 1 / 8);
    return isMythic ? "mythic" : "rare";
  }
  const u = byRarity.uncommon.length;
  const c = byRarity.common.length;
  const total = u + c;
  if (total === 0) return "common";
  return Math.random() < u / total ? "uncommon" : "common";
}

function buildPack(byRarity, slots) {
  const pack = [];

  for (const slot of slots) {
    const count = slot.count ?? 1;
    for (let i = 0; i < count; i++) {
      let rarity;

      if (slot.foilRareRate != null) {
        rarity = pickFoilRarity(byRarity, slot);
      } else if (slot.rarities.length === 1) {
        rarity = slot.rarities[0];
      } else if (
        slot.rarities.includes("rare") &&
        slot.rarities.includes("mythic")
      ) {
        const isMythic =
          byRarity.mythic.length > 0 &&
          Math.random() < (slot.mythicRate ?? 1 / 8);
        rarity = isMythic ? "mythic" : "rare";
      } else {
        const avail = slot.rarities.filter((r) => byRarity[r]?.length > 0);
        if (!avail.length) continue;
        rarity = pick(avail);
      }

      const pool = byRarity[rarity] ?? [];
      if (!pool.length) continue;

      const card = pick(pool);
      const isFoil = slot.foil ?? false;
      const rawPrice = isFoil
        ? (card.prices?.usd_foil ?? card.prices?.usd ?? null)
        : (card.prices?.usd ?? card.prices?.usd_foil ?? null);
      const price = rawPrice != null ? parseFloat(rawPrice) : null;

      pack.push({
        id: `${card.id}-${i}-${isFoil}`,
        name: card.name,
        image: card.image_uris?.normal ?? card.card_faces?.[0]?.image_uris?.normal,
        rarity,
        foil: isFoil,
        price: price != null && !isNaN(price) ? price : null,
        uri: card.scryfall_uri,
      });
    }
  }

  return pack;
}

// ── Gamification helpers ─────────────────────────────────────────────────────

function getSessionId() {
  let id = localStorage.getItem("mtg_session_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("mtg_session_id", id);
  }
  return id;
}

function computeBestHits(pack) {
  const hits = {};
  for (const rarity of ["common", "uncommon", "rare", "mythic"]) {
    const nonFoil = pack.filter((c) => c.rarity === rarity && !c.foil);
    const top = nonFoil.reduce(
      (a, c) => ((c.price ?? 0) > (a?.price ?? 0) ? c : a),
      null
    );
    if (top) hits[rarity] = top;
  }
  // Best foil non-rare
  const foilNR = pack.filter(
    (c) => c.foil && c.rarity !== "rare" && c.rarity !== "mythic"
  );
  const topFoilNR = foilNR.reduce(
    (a, c) => ((c.price ?? 0) > (a?.price ?? 0) ? c : a),
    null
  );
  if (topFoilNR) hits.foil_nr = topFoilNR;
  // Best foil rare/mythic
  const foilRare = pack.filter(
    (c) => c.foil && (c.rarity === "rare" || c.rarity === "mythic")
  );
  const topFoilRare = foilRare.reduce(
    (a, c) => ((c.price ?? 0) > (a?.price ?? 0) ? c : a),
    null
  );
  if (topFoilRare) hits.foil_rare = topFoilRare;
  return hits;
}

async function recordPackOpen(sessionId, setCode, pack, packValue) {
  const hits = computeBestHits(pack);
  const { data, error } = await supabase
    .from("pack_opens")
    .insert({
      session_id: sessionId,
      set_code: setCode,
      pack_value: packValue,
      cards: pack.map((c) => ({
        name: c.name,
        rarity: c.rarity,
        foil: c.foil,
        price: c.price ?? null,
        image: c.image,
        uri: c.uri,
      })),
      best_common: hits.common?.name ?? null,
      best_common_price: hits.common?.price ?? null,
      best_uncommon: hits.uncommon?.name ?? null,
      best_uncommon_price: hits.uncommon?.price ?? null,
      best_rare: hits.rare?.name ?? null,
      best_rare_price: hits.rare?.price ?? null,
      best_rare_foil: false,
      best_mythic: hits.mythic?.name ?? null,
      best_mythic_price: hits.mythic?.price ?? null,
      best_foil_nr: hits.foil_nr?.name ?? null,
      best_foil_nr_price: hits.foil_nr?.price ?? null,
      best_foil_nr_rarity: hits.foil_nr?.rarity ?? null,
    })
    .select("id")
    .single();
  if (error) console.warn("Failed to record pack open:", error.message);
  return data?.id ?? null;
}

// ── Component ────────────────────────────────────────────────────────────────
export default function MtgSimulator() {
  useEffect(() => {
    document.title = "MTG Booster Simulator — birdsofp.com";
  }, []);

  const [view, setView] = useState("select"); // "select" | "loading" | "result"
  const [selectedSet, setSelectedSet] = useState(null);
  const [pack, setPack] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState(null);
  const [sessionStats, setSessionStats] = useState({});
  const [loadingMsg, setLoadingMsg] = useState("");

  // Gamification state
  const [globalStats, setGlobalStats] = useState(null);
  const [shareModal, setShareModal] = useState(null); // null | { pack, setCode, packValue }
  const [shareName, setShareName] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [shareLoading, setShareLoading] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  const sessionId = useRef(getSessionId());
  const lastPackOpenId = useRef(null);

  const setConfig = selectedSet ? SETS[selectedSet] : null;

  useEffect(() => {
    supabase
      .rpc("get_pack_stats")
      .then(({ data }) => { if (data) setGlobalStats(data); })
      .catch(() => {});
  }, []);

  async function doOpen(setCode) {
    setError(null);
    setRevealed(false);
    setView("loading");

    const cfg = SETS[setCode];
    const alreadyCached = !!cardCache[setCode];
    setLoadingMsg(
      alreadyCached
        ? `Cracking a ${cfg.name} pack…`
        : `Fetching ${cfg.name} cards from Scryfall (${setCode === "fin" ? "~4 pages" : "~2 pages"})…`
    );

    try {
      const byRarity = await fetchAllCards(setCode);
      const newPack = buildPack(byRarity, cfg.slots);
      const total = newPack.reduce((s, c) => s + (c.price ?? 0), 0);

      setPack(newPack);
      setSelectedSet(setCode);
      setSessionStats((prev) => {
        const cur = prev[setCode] ?? { opens: 0, total: 0 };
        return {
          ...prev,
          [setCode]: { opens: cur.opens + 1, total: cur.total + total },
        };
      });
      setView("result");
      setTimeout(() => setRevealed(true), 150);

      // Record to Supabase (non-blocking)
      recordPackOpen(sessionId.current, setCode, newPack, total).then((id) => {
        lastPackOpenId.current = id;
        // Refresh global stats after recording
        supabase
          .rpc("get_pack_stats")
          .then(({ data }) => { if (data) setGlobalStats(data); })
          .catch(() => {});
      });
    } catch (e) {
      setError(e.message);
      setView("select");
    }
  }

  function handleSelectSet(setCode) {
    doOpen(setCode);
  }

  function handleOpenAnother() {
    doOpen(selectedSet);
  }

  async function handleShare() {
    if (!shareModal) return;
    setShareLoading(true);
    const { error: err } = await supabase.from("shared_packs").insert({
      pack_open_id: lastPackOpenId.current,
      session_id: sessionId.current,
      display_name: shareName.trim() || null,
      set_code: shareModal.setCode,
      set_name: SETS[shareModal.setCode].name,
      pack_value: shareModal.packValue,
      cards: shareModal.pack.map((c) => ({
        name: c.name,
        rarity: c.rarity,
        foil: c.foil,
        price: c.price ?? null,
        image: c.image,
        uri: c.uri,
      })),
      message: shareMessage.trim() || null,
    });
    setShareLoading(false);
    if (!err) {
      setShareModal(null);
      setShareName("");
      setShareMessage("");
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 5000);
    } else {
      console.warn("Share failed:", err.message);
    }
  }

  const totalValue = pack.reduce((s, c) => s + (c.price ?? 0), 0);

  const byRarityDisplay = ["mythic", "rare", "uncommon", "common"]
    .map((r) => ({
      rarity: r,
      cards: pack.filter((c) => c.rarity === r),
    }))
    .filter((g) => g.cards.length > 0);

  // Top 4 cards by value for share preview
  const topPackCards = [...pack]
    .sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
    .slice(0, 4);

  return (
    <div className="mtg-page">
      {/* Header */}
      <GameHeader
        title={content.games.mtg.title}
        subtitle={content.games.mtg.headerSub}
        backLabel={content.nav.backHome}
      >
        <Link to="/feed" className="mtg-feed-link">🃏 Feed</Link>
      </GameHeader>

      {/* ── Global Stats Bar ── */}
      {globalStats && (
        <div className="global-stats-bar">
          <span className="gs-item">
            <span className="gs-num">{(globalStats.alltime?.count ?? 0).toLocaleString()}</span>
            <span className="gs-label">packs opened</span>
          </span>
          <span className="gs-divider" />
          <span className="gs-item">
            <span className="gs-num">${parseFloat(globalStats.alltime?.value ?? 0).toFixed(0)}</span>
            <span className="gs-label">total value pulled</span>
          </span>
          {globalStats.best_mythic?.name && (
            <>
              <span className="gs-divider" />
              <span className="gs-item gs-best">
                <span className="gs-best-label">🏆 Best mythic</span>
                <span className="gs-best-card">{globalStats.best_mythic.name}</span>
                <span className="gs-best-price">${parseFloat(globalStats.best_mythic.price ?? 0).toFixed(2)}</span>
              </span>
            </>
          )}
          {globalStats.best_rare?.name && (
            <>
              <span className="gs-divider" />
              <span className="gs-item gs-best">
                <span className="gs-best-label">✨ Best rare</span>
                <span className="gs-best-card">{globalStats.best_rare.name}</span>
                <span className="gs-best-price">${parseFloat(globalStats.best_rare.price ?? 0).toFixed(2)}</span>
              </span>
            </>
          )}
          <span className="gs-divider" />
          <span className="gs-item">
            <span className="gs-num">{(globalStats.today?.count ?? 0).toLocaleString()}</span>
            <span className="gs-label">today</span>
          </span>
        </div>
      )}

      {/* ── SET SELECTION ── */}
      {view === "select" && (
        <main className="mtg-main">
          {error && (
            <div className="mtg-error">
              ⚠ {error} — Check your connection and try again.
            </div>
          )}
          <p className="choose-prompt">Choose a set to crack open</p>
          <div className="set-grid">
            {Object.entries(SETS).map(([code, s]) => (
              <button
                key={code}
                className="set-card"
                style={{ "--bg": s.bg, "--accent": s.accent }}
                onClick={() => handleSelectSet(code)}
              >
                <span className="set-card-sub">{s.subtitle}</span>
                <h2 className="set-card-name">{s.name}</h2>
                <p className="set-card-desc">{s.description}</p>
                {sessionStats[code] && (
                  <div className="set-card-stats">
                    {sessionStats[code].opens} pack{sessionStats[code].opens !== 1 ? "s" : ""} opened ·{" "}
                    ${(sessionStats[code].total / sessionStats[code].opens).toFixed(2)} avg value
                  </div>
                )}
                <span className="set-card-cta" style={{ color: s.accent }}>
                  Open Pack →
                </span>
              </button>
            ))}
          </div>
        </main>
      )}

      {/* ── LOADING ── */}
      {view === "loading" && (
        <main className="mtg-main mtg-loading">
          <div className="spinner" />
          <p>{loadingMsg}</p>
          <p className="loading-sub">First load fetches all cards; subsequent packs are instant.</p>
        </main>
      )}

      {/* ── RESULT ── */}
      {view === "result" && setConfig && (
        <main className="mtg-main">
          {/* Pack meta */}
          <div className="pack-meta">
            <div className="pack-meta-left">
              <h2>{setConfig.name}</h2>
              <span className="pack-meta-sub">{setConfig.subtitle}</span>
            </div>
            <div className="pack-value" style={{ "--accent": setConfig.accent }}>
              <span className="pack-value-label">Pack Value</span>
              <span className="pack-value-amount">${totalValue.toFixed(2)}</span>
            </div>
          </div>

          {/* Cards */}
          <div className="cards-grid">
            {pack.map((card, i) => (
              <a
                key={card.id}
                href={card.uri}
                target="_blank"
                rel="noreferrer"
                className={`card-slot ${revealed ? "revealed" : ""} rarity-${card.rarity} ${card.foil ? "foil" : ""}`}
                style={{ transitionDelay: `${i * 45}ms` }}
                title={`${card.name}${card.price != null ? ` — $${card.price.toFixed(2)}` : ""}`}
              >
                <img src={card.image} alt={card.name} loading="lazy" />
                <div className="card-badges">
                  {card.foil && <span className="badge-foil">✦ Foil</span>}
                  <span className="badge-price">
                    {card.price != null ? `$${card.price.toFixed(2)}` : "—"}
                  </span>
                </div>
              </a>
            ))}
          </div>

          {/* Actions */}
          <div className="pack-actions">
            <button
              className="btn-another"
              style={{ background: setConfig.accent }}
              onClick={handleOpenAnother}
            >
              Open Another Pack
            </button>
            <button
              className="btn-share"
              onClick={() =>
                setShareModal({ pack, setCode: selectedSet, packValue: totalValue })
              }
            >
              📤 Share to Feed
            </button>
            <button
              className="btn-change"
              onClick={() => { setView("select"); setSelectedSet(null); }}
            >
              Change Set
            </button>
          </div>

          {/* Share success toast */}
          {shareSuccess && (
            <div className="share-toast">
              ✅ Posted to the feed!{" "}
              <Link to="/feed" className="share-toast-link">View Feed →</Link>
            </div>
          )}

          {/* Rarity breakdown */}
          <div className="rarity-breakdown">
            <h3>Pack Breakdown</h3>
            {byRarityDisplay.map(({ rarity, cards }) => (
              <div key={rarity} className="rarity-row">
                <span className={`rarity-label rarity-${rarity}`}>
                  {rarity}
                </span>
                <span className="rarity-names">
                  {cards.map((c) => (
                    <span key={c.id} className={c.foil ? "foil-name" : ""}>
                      {c.name}{c.foil ? " ✦" : ""}
                    </span>
                  ))}
                </span>
                <span className="rarity-subtotal">
                  ${cards.reduce((s, c) => s + (c.price ?? 0), 0).toFixed(2)}
                </span>
              </div>
            ))}

            {sessionStats[selectedSet] && (
              <div className="session-stats">
                Session: {sessionStats[selectedSet].opens} packs · $
                {sessionStats[selectedSet].total.toFixed(2)} total ·{" "}
                ${(sessionStats[selectedSet].total / sessionStats[selectedSet].opens).toFixed(2)} avg
              </div>
            )}
          </div>
        </main>
      )}

      {/* ── SHARE MODAL ── */}
      {shareModal && (
        <div className="share-overlay" onClick={() => setShareModal(null)}>
          <div className="share-modal" onClick={(e) => e.stopPropagation()}>
            <div className="share-modal-header">
              <h3>Share to Feed</h3>
              <button className="share-close" onClick={() => setShareModal(null)}>✕</button>
            </div>

            <div className="share-set-badge" style={{ color: SETS[shareModal.setCode].accent }}>
              {SETS[shareModal.setCode].name} · ${shareModal.packValue.toFixed(2)}
            </div>

            {/* Top card previews */}
            <div className="share-top-cards">
              {topPackCards.map((card) => (
                <div key={card.id} className={`share-thumb rarity-${card.rarity} ${card.foil ? "foil" : ""}`}>
                  <img src={card.image} alt={card.name} />
                </div>
              ))}
            </div>

            <input
              className="share-input"
              placeholder="Your name (optional)"
              value={shareName}
              onChange={(e) => setShareName(e.target.value)}
              maxLength={30}
            />
            <textarea
              className="share-input share-textarea"
              placeholder="Caption (optional)"
              value={shareMessage}
              onChange={(e) => setShareMessage(e.target.value)}
              maxLength={200}
              rows={2}
            />

            <div className="share-modal-actions">
              <button
                className="btn-share-confirm"
                onClick={handleShare}
                disabled={shareLoading}
              >
                {shareLoading ? "Sharing…" : "📤 Post to Feed"}
              </button>
              <button className="btn-change" onClick={() => setShareModal(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
