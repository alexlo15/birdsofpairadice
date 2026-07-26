import { useState, useEffect, useRef, useMemo } from "react";
import GameHeader from "../components/GameHeader";
import content from "../content.json";
import sampleJson from "../assets/sample.json";
import "./Rivals.css";

// ── Asset globs (Vite eager-loads all at build time) ─────────────────────────
const avatarGlob = import.meta.glob("../assets/rivals_assets/hero-icons-avatars/*.png", { eager: true });
const prestigeGlob = import.meta.glob("../assets/rivals_assets/hero-prestige-images/*.png", { eager: true });
const logoGlob = import.meta.glob("../assets/rivals_assets/hero-logos/*.png", { eager: true });
const storyGlob = import.meta.glob("../assets/rivals_assets/hero-story-images/*.png", { eager: true });
const silGlob = import.meta.glob("../assets/rivals_assets/hero-silhouette-images/*.png", { eager: true });
const profGlob = import.meta.glob("../assets/rivals_assets/proficiency-badges/*.png", { eager: true });
const roleGlob = import.meta.glob("../assets/rivals_assets/role-icons/*.png", { eager: true });
const rankGlob = import.meta.glob("../assets/rivals_assets/rank-logos/*.png", { eager: true });

function img(glob, key) {
  return glob[key]?.default ?? null;
}

const getAvatar = (slug) => img(avatarGlob, `../assets/rivals_assets/hero-icons-avatars/${slug}_avatar.png`);
const getPrestige = (slug) => img(prestigeGlob, `../assets/rivals_assets/hero-prestige-images/${slug}_prestige.png`) ?? img(prestigeGlob, `../assets/rivals_assets/hero-prestige-images/${slug}_restige.png`); // typo fallback
const getLogo = (name) => img(logoGlob, `../assets/rivals_assets/hero-logos/${name} Hero Logo.png`);
const getStory = (name) => img(storyGlob, `../assets/rivals_assets/hero-story-images/${name} Story.png`);
const getSil = (name) => img(silGlob, `../assets/rivals_assets/hero-silhouette-images/${name} Silhouette.png`);
const getProfBadge = (n) => img(profGlob, `../assets/rivals_assets/proficiency-badges/icon_heroproficiency_badge_0${n}.png`);
const getRoleIcon = (role) => img(roleGlob, `../assets/rivals_assets/role-icons/${role}.png`);

const RANK_FILES = {
  bronze: "1 Bronze Rank.png",
  silver: "2 Silver Rank.png",
  gold: "3 Gold Rank.png",
  platinum: "4 Platinum Rank.png",
  diamond: "5 Diamond Rank.png",
  grandmaster: "6 Grandmaster Rank.png",
  celestial: "7 Celestial Rank.png",
  eternity: "8 Eternity Rank.png",
  "one above all": "9 One Above All Rank.png",
};
function getRankImage(rankName) {
  if (!rankName) return null;
  const key = Object.keys(RANK_FILES).find((k) => rankName.toLowerCase().includes(k));
  if (!key) return null;
  return img(rankGlob, `../assets/rivals_assets/rank-logos/${RANK_FILES[key]}`);
}

// ── Supabase proxy call ───────────────────────────────────────────────────────
async function callProxy(username, force = false) {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rivals-proxy` + `?username=${encodeURIComponent(username)}${force ? "&force=1" : ""}`;
  const resp = await fetch(url, {
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body?.error ?? `HTTP ${resp.status}`);
  }
  return resp.json();
}

// ── Static hero fallback manifest ─────────────────────────────────────────────
// slug        = avatar filename prefix  (also used for prestige)
// name        = display name            (used for logo / story / silhouette filenames)
// role        = Vanguard | Duelist | Strategist
// difficulty  = 1 (easy) | 2 (medium) | 3 (hard)
export const HEROES = [
  { slug: "adam-warlock", name: "Adam Warlock", role: "Strategist", difficulty: 2 },
  { slug: "angela", name: "Angela", role: "Duelist", difficulty: 2 },
  { slug: "black-panther", name: "Black Panther", role: "Duelist", difficulty: 2 },
  { slug: "black-widow", name: "Black Widow", role: "Duelist", difficulty: 1 },
  { slug: "blade", name: "Blade", role: "Duelist", difficulty: 2 },
  { slug: "captain-america", name: "Captain America", role: "Vanguard", difficulty: 1 },
  { slug: "cloak-and-dagger", name: "Cloak & Dagger", role: "Strategist", difficulty: 3 },
  { slug: "daredevil", name: "Daredevil", role: "Duelist", difficulty: 2 },
  { slug: "deadpool", name: "Deadpool", role: "Duelist", difficulty: 1 },
  { slug: "doctor-strange", name: "Doctor Strange", role: "Vanguard", difficulty: 3 },
  { slug: "elsa_bloodstone", name: "Elsa Bloodstone", role: "Duelist", difficulty: 2 },
  { slug: "emma-frost", name: "Emma Frost", role: "Vanguard", difficulty: 2 },
  { slug: "gambit", name: "Gambit", role: "Duelist", difficulty: 3 },
  { slug: "groot", name: "Groot", role: "Vanguard", difficulty: 1 },
  { slug: "hawkeye", name: "Hawkeye", role: "Duelist", difficulty: 2 },
  { slug: "hela", name: "Hela", role: "Duelist", difficulty: 2 },
  { slug: "hulk", name: "Hulk", role: "Vanguard", difficulty: 1 },
  { slug: "human-torch", name: "Human Torch", role: "Duelist", difficulty: 2 },
  { slug: "invisible-woman", name: "Invisible Woman", role: "Strategist", difficulty: 2 },
  { slug: "iron-fist", name: "Iron Fist", role: "Duelist", difficulty: 3 },
  { slug: "iron-man", name: "Iron Man", role: "Duelist", difficulty: 2 },
  { slug: "jeff-the-land-shark", name: "Jeff the Land Shark", role: "Strategist", difficulty: 1 },
  { slug: "loki", name: "Loki", role: "Strategist", difficulty: 2 },
  { slug: "luna-snow", name: "Luna Snow", role: "Strategist", difficulty: 2 },
  { slug: "magik", name: "Magik", role: "Duelist", difficulty: 2 },
  { slug: "magneto", name: "Magneto", role: "Vanguard", difficulty: 3 },
  { slug: "mantis", name: "Mantis", role: "Strategist", difficulty: 2 },
  { slug: "mister-fantastic", name: "Mister Fantastic", role: "Vanguard", difficulty: 3 },
  { slug: "moon-knight", name: "Moon Knight", role: "Duelist", difficulty: 2 },
  { slug: "namor", name: "Namor", role: "Duelist", difficulty: 2 },
  { slug: "peni-parker", name: "Peni Parker", role: "Vanguard", difficulty: 3 },
  { slug: "phoenix", name: "Phoenix", role: "Duelist", difficulty: 3 },
  { slug: "psylocke", name: "Psylocke", role: "Duelist", difficulty: 2 },
  { slug: "rocket-raccoon", name: "Rocket Raccoon", role: "Strategist", difficulty: 1 },
  { slug: "rogue", name: "Rogue", role: "Duelist", difficulty: 2 },
  { slug: "scarlet-witch", name: "Scarlet Witch", role: "Duelist", difficulty: 2 },
  { slug: "spider-man", name: "Spider-Man", role: "Duelist", difficulty: 2 },
  { slug: "squirrel-girl", name: "Squirrel Girl", role: "Strategist", difficulty: 1 },
  { slug: "star-lord", name: "Star-Lord", role: "Duelist", difficulty: 1 },
  { slug: "storm", name: "Storm", role: "Duelist", difficulty: 2 },
  { slug: "the-punisher", name: "The Punisher", role: "Duelist", difficulty: 1 },
  { slug: "the-thing", name: "The Thing", role: "Vanguard", difficulty: 1 },
  { slug: "thor", name: "Thor", role: "Vanguard", difficulty: 2 },
  { slug: "ultron", name: "Ultron", role: "Strategist", difficulty: 2 },
  { slug: "venom", name: "Venom", role: "Vanguard", difficulty: 2 },
  { slug: "white_fox", name: "White Fox", role: "Duelist", difficulty: 2 },
  { slug: "winter-soldier", name: "Winter Soldier", role: "Duelist", difficulty: 2 },
  { slug: "wolverine", name: "Wolverine", role: "Duelist", difficulty: 2 },
];

const ROLE_COLORS = {
  Vanguard: "#3b82f6",
  Duelist: "#e8504a",
  Strategist: "#22d47a",
};

// Normalize hero name for fuzzy matching (strip spaces, hyphens, punctuation → lowercase)
function normalize(str) {
  return (str ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

// ── tracker.gg response parser ────────────────────────────────────────────────
function parseProfile(raw, heroByNorm) {
  if (!raw?.data) return null;
  const { segments = [], platformInfo = {} } = raw.data;

  const overviewSeg = segments.find((s) => s.type === "overview");
  const heroSegs = segments.filter((s) => s.type === "hero");

  const sv = (seg, key) => seg?.stats?.[key]?.value ?? null;
  const sd = (seg, key) => seg?.stats?.[key]?.displayValue ?? null;

  // Rank lives in overviewSeg.stats.ranked.metadata (tierName, iconUrl)
  const rankMeta = overviewSeg?.stats?.ranked?.metadata ?? null;

  const heroes = heroSegs.map((h) => {
    const tName    = h.metadata?.name ?? "";
    const manifest = heroByNorm[normalize(tName)] ?? null;
    const tps      = sv(h, "timePlayed") ?? 0;
    return {
      trackerName:       tName,
      manifest,
      matchesPlayed:     Math.round(sv(h, "matchesPlayed") ?? 0),
      wins:              Math.round(sv(h, "matchesWon") ?? 0),
      winPct:            sv(h, "matchesWinPct") ?? 0,
      kills:             sv(h, "kills") ?? 0,
      deaths:            sv(h, "deaths") ?? 0,
      assists:           sv(h, "assists") ?? 0,
      kda:               sv(h, "kdaRatio") ?? 0,
      timePlayedSeconds: tps,
      timePlayed:        sd(h, "timePlayed") ?? formatSeconds(tps),
      damage:            Math.round(sv(h, "totalHeroDamage") ?? 0),
      healing:           Math.round(sv(h, "totalHeroHeal") ?? 0),
      mvp:               sv(h, "totalMvp") ?? 0,
      svp:               sv(h, "totalSvp") ?? 0,
      multiKills:        sv(h, "continueKills3") ?? 0,
    };
  });

  return {
    username:  platformInfo.platformUserHandle ?? "",
    rankName:  rankMeta?.tierName ?? null,
    rankImage: rankMeta?.iconUrl ?? null,
    overview: {
      matchesPlayed: sv(overviewSeg, "matchesPlayed") ?? 0,
      wins:          sv(overviewSeg, "matchesWon") ?? 0,
      winPct:        sv(overviewSeg, "matchesWinPct") ?? 0,
      kills:         sv(overviewSeg, "kills") ?? 0,
      deaths:        sv(overviewSeg, "deaths") ?? 0,
      assists:       sv(overviewSeg, "assists") ?? 0,
      kda:           sv(overviewSeg, "kdaRatio") ?? 0,
      timePlayed:    sd(overviewSeg, "timePlayed") ?? "—",
      damage:        Math.round(sv(overviewSeg, "totalHeroDamage") ?? 0),
      mvp:           sv(overviewSeg, "totalMvp") ?? 0,
      svp:           sv(overviewSeg, "totalSvp") ?? 0,
    },
    heroes,
  };
}

function formatSeconds(s) {
  if (!s) return "0m";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function fmtNum(n) {
  if (n == null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function fmtPct(n) {
  if (n == null) return "—";
  return `${Number(n).toFixed(1)}%`;
}

function fmtKda(n) {
  if (n == null) return "—";
  return Number(n).toFixed(2);
}

// ── Difficulty dots ──────────────────────────────────────────────────────────
function DifficultyDots({ level }) {
  return (
    <span className="diff-dots" aria-label={`Difficulty ${level}/3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`diff-dot ${i <= level ? "filled" : ""}`} />
      ))}
    </span>
  );
}

// ── Stat tile ────────────────────────────────────────────────────────────────
function StatTile({ label, value, sub }) {
  return (
    <div className="stat-tile">
      <div className="stat-tile-value">{value}</div>
      <div className="stat-tile-label">{label}</div>
      {sub && <div className="stat-tile-sub">{sub}</div>}
    </div>
  );
}

// ── Hero row in scroller ─────────────────────────────────────────────────────
function HeroRow({ hero, heroData, active, onClick }) {
  const prestige = getPrestige(hero.slug);
  const roleIconUrl = getRoleIcon(hero.role);
  const roleColor = ROLE_COLORS[hero.role] ?? "#888";
  const played = (heroData?.matchesPlayed ?? 0) > 0;

  return (
    <button className={`hero-row ${active ? "active" : ""} ${!played ? "unplayed" : ""}`} style={{ "--role-color": roleColor }} onClick={onClick} title={hero.name}>
      <span className="hero-row-select-indicator" />

      {/* Full-bleed prestige art */}
      {prestige ? <span className="hero-row-prestige-bg" style={{ backgroundImage: `url(${prestige})` }} /> : <span className="hero-row-prestige-bg hero-row-prestige-fallback" />}
      <span className="hero-row-overlay" />

      {/* Bottom label row */}
      <span className="hero-row-bottom">
        <span className="hero-row-name">{hero.name}</span>
        <span className="hero-row-bottom-right">
          {played && <span className="hero-row-kda">{fmtKda(heroData.kda)}</span>}
          {roleIconUrl && <img src={roleIconUrl} alt={hero.role} className="hero-row-role-icon" />}
        </span>
      </span>
    </button>
  );
}

// ── Hero spotlight ────────────────────────────────────────────────────────────
function HeroSpotlight({ hero, heroData }) {
  const storyUrl = getStory(hero.name);
  const logoUrl = getLogo(hero.name);
  const roleIconUrl = getRoleIcon(hero.role);
  const roleColor = ROLE_COLORS[hero.role] ?? "#888";
  const played = (heroData?.matchesPlayed ?? 0) > 0;

  const kills = heroData?.kills ?? 0;
  const deaths = heroData?.deaths ?? 0;
  const assists = heroData?.assists ?? 0;

  return (
    <div className="spotlight" key={hero.slug}>
      {/* Background */}
      <div className="spotlight-bg">
        {storyUrl && <img src={storyUrl} alt={hero.name} className="spotlight-bg-img" draggable={false} />}
        <div className="spotlight-bg-overlay" style={{ "--role-color": roleColor }} />
      </div>

      {/* Content */}
      <div className="spotlight-content">
        {/* Role chip */}
        <div className="spotlight-role" style={{ "--role-color": roleColor }}>
          {roleIconUrl && <img src={roleIconUrl} alt={hero.role} className="spotlight-role-icon" />}
          <span>{hero.role}</span>
        </div>

        {/* Hero logo */}
        {logoUrl && <img src={logoUrl} alt={hero.name} className="spotlight-logo" draggable={false} />}
        {!logoUrl && <h2 className="spotlight-name-fallback">{hero.name}</h2>}

        {/* Difficulty */}
        <div className="spotlight-difficulty">
          <span className="spotlight-diff-label">Difficulty</span>
          <DifficultyDots level={hero.difficulty} />
        </div>

        {/* Stats (only if played) */}
        {played ? (
          <div className="spotlight-stats">
            <StatTile label="KDA" value={fmtKda(heroData.kda)} />
            <StatTile label="Win Rate" value={fmtPct(heroData.winPct)} />
            <StatTile label="Matches" value={fmtNum(heroData.matchesPlayed)} sub={`${fmtNum(heroData.wins)} W`} />
            <StatTile label="Kills" value={fmtNum(kills)} />
            <StatTile label="Deaths" value={fmtNum(deaths)} />
            <StatTile label="Assists" value={fmtNum(assists)} />
            <StatTile label="Time" value={heroData.timePlayed} />
            <StatTile label="Damage" value={fmtNum(heroData.damage)} />
            {heroData.healing > 0 && <StatTile label="Healing" value={fmtNum(heroData.healing)} />}
            {heroData.mvp > 0 && <StatTile label="MVPs" value={fmtNum(heroData.mvp)} />}
            {heroData.svp > 0 && <StatTile label="SVPs" value={fmtNum(heroData.svp)} />}
            {heroData.multiKills > 0 && <StatTile label="Multi-Kills" value={fmtNum(heroData.multiKills)} />}
          </div>
        ) : (
          <div className="spotlight-unplayed">
            <div className="spotlight-unplayed-text">No games recorded</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Retro 3-D globe hero select ───────────────────────────────────────────────
const GLOBE_RADIUS = 220;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function HeroGlobe({ heroes, onHeroClick, activeSlug }) {
  const wrapRef = useRef(null);
  const st = useRef({ rx: -20, ry: 20, vx: 0, vy: 0.15, drag: false, lx: 0, ly: 0 });
  const rafRef = useRef(null);

  // Fibonacci sphere — evenly distributes any N heroes
  const positions = useMemo(() => {
    const n = heroes.length;
    if (!n) return [];
    return heroes.map((hero, i) => {
      const y = n > 1 ? 1 - (i / (n - 1)) * 2 : 0;
      const theta = GOLDEN_ANGLE * i;
      return {
        hero,
        lat: Math.asin(Math.max(-1, Math.min(1, y))) * (180 / Math.PI),
        lon: ((theta * 180) / Math.PI) % 360,
      };
    });
  }, [heroes]);

  // Animation loop — writes directly to DOM, no React state updates
  useEffect(() => {
    let prev = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - prev) / 16.67, 3);
      prev = now;
      const s = st.current;
      if (!s.drag) {
        s.vy += (0.15 - s.vy) * 0.02; // glide back to auto-rotate speed
        s.vx *= 0.92;
      }
      s.ry += s.vy * dt;
      s.rx = Math.max(-40, Math.min(40, s.rx + s.vx * dt));
      if (wrapRef.current) {
        wrapRef.current.style.transform = `rotateX(${s.rx}deg) rotateY(${s.ry}deg)`;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // Pointer handlers — no setPointerCapture so card clicks still fire
  function onPD(e) {
    const s = st.current;
    s.drag = true;
    s.moved = false;
    s.lx = e.clientX;
    s.ly = e.clientY;
    s.vx = 0;
    s.vy = 0;
  }
  function onPM(e) {
    const s = st.current;
    if (!s.drag) return;
    const dx = e.clientX - s.lx,
      dy = e.clientY - s.ly;
    if (Math.abs(dx) + Math.abs(dy) > 4) s.moved = true;
    s.vx = dy * 0.35;
    s.vy = dx * 0.35;
    s.rx = Math.max(-40, Math.min(40, s.rx + dy * 0.35));
    s.ry += dx * 0.35;
    s.lx = e.clientX;
    s.ly = e.clientY;
  }
  function onPU() {
    st.current.drag = false;
  }

  const LAT_RINGS = [-55, -35, -15, 5, 25, 45, 65];
  const LON_LINES = Array.from({ length: 10 }, (_, i) => i * 36);

  return (
    <div className="globe-scene" onPointerDown={onPD} onPointerMove={onPM} onPointerUp={onPU} onPointerLeave={onPU}>
      <div className="globe-glow-ring globe-glow-ring-1" />
      <div className="globe-glow-ring globe-glow-ring-2" />

      <div className="globe-3d" ref={wrapRef}>
        {/* Latitude rings */}
        {LAT_RINGS.map((lat) => {
          const lr = (lat * Math.PI) / 180;
          const r = GLOBE_RADIUS * Math.cos(lr);
          const yOff = -GLOBE_RADIUS * Math.sin(lr);
          return (
            <div
              key={`la${lat}`}
              className="globe-lat-line"
              style={{
                width: r * 2,
                height: r * 2,
                marginLeft: -r,
                marginTop: -r,
                transform: `translateY(${yOff}px) rotateX(90deg)`,
              }}
            />
          );
        })}

        {/* Longitude meridians */}
        {LON_LINES.map((lon) => (
          <div
            key={`lo${lon}`}
            className="globe-lon-line"
            style={{
              width: GLOBE_RADIUS * 2,
              height: GLOBE_RADIUS * 2,
              marginLeft: -GLOBE_RADIUS,
              marginTop: -GLOBE_RADIUS,
              transform: `rotateY(${lon}deg)`,
            }}
          />
        ))}

        {/* Hero cards */}
        {positions.map(({ hero, lat, lon }) => {
          const avatar = getAvatar(hero.slug);
          const roleColor = ROLE_COLORS[hero.role] ?? "#888";
          return (
            <button
              key={hero.slug}
              className={`globe-card${hero.slug === activeSlug ? " globe-card-active" : ""}`}
              style={{
                "--role-color": roleColor,
                // right-to-left: push to surface → tilt to lat → spin to lon
                transform: `rotateY(${lon}deg) rotateX(${lat}deg) translateZ(${GLOBE_RADIUS}px)`,
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!st.current.moved) onHeroClick?.(hero);
              }}
              title={hero.name}
            >
              {avatar ? <img src={avatar} alt={hero.name} draggable={false} /> : <span className="globe-card-initial">{hero.name[0]}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
const SORT_OPTIONS = [
  { key: "alpha", label: "A–Z" },
  { key: "playtime", label: "Time" },
  { key: "kda", label: "KDA" },
  { key: "winpct", label: "Win%" },
  { key: "role", label: "Role" },
];

const ROLE_ORDER = { Vanguard: 0, Duelist: 1, Strategist: 2 };

export default function Rivals() {
  useEffect(() => {
    document.title = "Marvel Rivals User Stats";
  }, []);

  const heroes = HEROES;
  const [searchInput, setSearchInput] = useState("");
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedHero, setSelectedHero] = useState(null);
  const [idleHero, setIdleHero] = useState(null); // hero selected on globe
  const [sort, setSort] = useState("playtime");

  const railRef = useRef(null);

  // ── Build hero lookup map (name → manifest) ──────────────────────────────
  const heroByNorm = useMemo(
    () =>
      Object.fromEntries(
        HEROES.flatMap((h) => [
          [normalize(h.name), h],
          [normalize(h.trackerName ?? h.name), h],
        ]),
      ),
    [],
  );

  // ── Auto-load sample profile on mount (for dev/testing) ─────────────────
  useEffect(() => {
    const parsed = parseProfile(sampleJson.profile.raw_data, heroByNorm);
    if (!parsed) return;
    setProfile(parsed);
    const top = parsed.heroes.reduce(
      (best, h) => (h.timePlayedSeconds > (best?.timePlayedSeconds ?? 0) ? h : best),
      null
    );
    setSelectedHero((top?.manifest ?? HEROES[0])?.slug ?? null);
  }, [heroByNorm]);

  // ── Map tracker hero name → stats ────────────────────────────────────────
  const heroDataMap = useMemo(() => {
    if (!profile) return {};
    return Object.fromEntries(
      profile.heroes.map((h) => {
        const key = h.manifest?.slug ?? normalize(h.trackerName);
        return [key, h];
      }),
    );
  }, [profile]);

  function getHeroData(slug) {
    return heroDataMap[slug] ?? null;
  }

  // ── Sorted hero list for scroller ─────────────────────────────────────────
  const sortedHeroes = useMemo(() => {
    const list = [...heroes];
    switch (sort) {
      case "playtime":
        return list.sort((a, b) => {
          const ta = getHeroData(a.slug)?.timePlayedSeconds ?? -1;
          const tb = getHeroData(b.slug)?.timePlayedSeconds ?? -1;
          return tb - ta;
        });
      case "kda":
        return list.sort((a, b) => {
          const ka = getHeroData(a.slug)?.kda ?? -1;
          const kb = getHeroData(b.slug)?.kda ?? -1;
          return kb - ka;
        });
      case "winpct":
        return list.sort((a, b) => {
          const wa = getHeroData(a.slug)?.winPct ?? -1;
          const wb = getHeroData(b.slug)?.winPct ?? -1;
          return wb - wa;
        });
      case "role":
        return list.sort((a, b) => {
          const ro = (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9);
          return ro !== 0 ? ro : a.name.localeCompare(b.name);
        });
      default: // alpha
        return list.sort((a, b) => a.name.localeCompare(b.name));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, heroDataMap]);

  const activeHeroObj = selectedHero ? (heroes.find((h) => h.slug === selectedHero) ?? null) : null;

  // Prefer remote CDN URL from tracker.gg; fall back to local asset
  const rankImage = profile?.rankImage ?? (profile?.rankName ? getRankImage(profile.rankName) : null);

  // ── Player search ─────────────────────────────────────────────────────────
  async function handleSearch(force = false) {
    const username = searchInput.trim();
    if (!username) return;
    setLoading(true);
    setError(null);
    try {
      const result = await callProxy(username, force);
      const parsed = parseProfile(result.profile?.raw_data, heroByNorm);
      if (!parsed) throw new Error("No data returned for that username.");
      setProfile(parsed);
      setIdleHero(null); // exit browse mode if active

      // Auto-select the hero with most playtime
      const topHero = parsed.heroes.reduce((best, h) => (h.timePlayedSeconds > (best?.timePlayedSeconds ?? 0) ? h : best), null);
      setSelectedHero((topHero?.manifest ?? HEROES[0])?.slug ?? null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rivals-page">
      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <GameHeader title={content.games.rivals.title} subtitle={content.games.rivals.headerSub} backLabel={content.nav.backHome}>
        <div className="rivals-search">
          <input className="rivals-search-input" type="text" placeholder="Enter player name…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} autoComplete="off" spellCheck={false} />
          <button className="rivals-search-btn" onClick={handleSearch} disabled={loading}>
            {loading ? "…" : "Search"}
          </button>
        </div>
      </GameHeader>

      {/* ── GLOBE (no hero selected, no profile) ─────────────────────────── */}
      {!profile && !loading && !idleHero && (
        <div className="rivals-idle">
          <div className="rivals-idle-prompt">
            <h2>Search a Marvel Rivals player</h2>
            <p>Enter a username above to load their hero stats — or click any hero to browse.</p>
          </div>
          <HeroGlobe heroes={heroes} onHeroClick={setIdleHero} activeSlug={null} />
        </div>
      )}

      {/* ── HERO BROWSE (hero clicked on globe, no profile) ─────────────── */}
      {!profile && !loading && idleHero && (
        <div className="rivals-body">
          <div className="browse-bar">
            <button className="browse-back-btn" onClick={() => setIdleHero(null)}>
              ← Globe
            </button>
            <span className="browse-bar-label">Hero Roster</span>
          </div>
          <div className="rivals-layout rivals-layout-browse">
            <aside className="rivals-rail">
              <div className="rail-sort">
                {SORT_OPTIONS.map((o) => (
                  <button key={o.key} className={`rail-sort-btn ${sort === o.key ? "active" : ""}`} onClick={() => setSort(o.key)}>
                    {o.label}
                  </button>
                ))}
              </div>
              <div className="rail-heroes">
                {sortedHeroes.map((hero) => (
                  <HeroRow key={hero.slug} hero={hero} heroData={null} active={idleHero?.slug === hero.slug} onClick={() => setIdleHero(hero)} />
                ))}
              </div>
            </aside>
            <div className="rivals-main">
              <HeroSpotlight hero={idleHero} heroData={null} />
            </div>
          </div>
        </div>
      )}

      {/* ── LOADING ────────────────────────────────────────────────────────── */}
      {loading && (
        <div className="rivals-loading">
          <div className="rivals-spinner" />
          <p>Loading profile…</p>
        </div>
      )}

      {/* ── ERROR ──────────────────────────────────────────────────────────── */}
      {error && !loading && <div className="rivals-error">⚠ {error}</div>}

      {/* ── PROFILE VIEW ───────────────────────────────────────────────────── */}
      {profile && !loading && (
        <div className="rivals-body">
          {/* Player card */}
          <div className="player-card">
            <div className="player-card-left">
              {rankImage ? <img src={rankImage} alt={profile.rankName} className="player-rank-img" /> : <div className="player-rank-placeholder" />}
              <div className="player-card-info">
                <div className="player-username">{profile.username}</div>
                {profile.rankName && <div className="player-rank-name">{profile.rankName}</div>}
              </div>
            </div>

            <div className="player-card-stats">
              <div className="player-stat">
                <span className="player-stat-v">{fmtNum(profile.overview.matchesPlayed)}</span>
                <span className="player-stat-l">Matches</span>
              </div>
              <div className="player-stat">
                <span className="player-stat-v">{fmtPct(profile.overview.winPct)}</span>
                <span className="player-stat-l">Win Rate</span>
              </div>
              <div className="player-stat">
                <span className="player-stat-v">{fmtKda(profile.overview.kda)}</span>
                <span className="player-stat-l">KDA</span>
              </div>
              <div className="player-stat">
                <span className="player-stat-v">{fmtNum(profile.overview.kills)}</span>
                <span className="player-stat-l">Kills</span>
              </div>
            </div>

            <div className="player-card-actions">
              <button className="update-btn" onClick={handleSearch} disabled={loading} title="Trigger update then refresh from Marvel Rivals API">
                {loading ? "Updating…" : "↻ Update"}
              </button>
            </div>
          </div>

          {/* Two-column layout */}
          <div className="rivals-layout">
            {/* ── LEFT RAIL: hero scroller ─────────────────────────────── */}
            <aside className="rivals-rail" ref={railRef}>
              <div className="rail-sort">
                {SORT_OPTIONS.map((o) => (
                  <button key={o.key} className={`rail-sort-btn ${sort === o.key ? "active" : ""}`} onClick={() => setSort(o.key)}>
                    {o.label}
                  </button>
                ))}
              </div>
              <div className="rail-heroes">
                {sortedHeroes.map((hero) => (
                  <HeroRow key={hero.slug} hero={hero} heroData={getHeroData(hero.slug)} active={selectedHero === hero.slug} onClick={() => setSelectedHero(hero.slug)} />
                ))}
              </div>
            </aside>

            {/* ── RIGHT PANEL ──────────────────────────────────────────── */}
            <div className="rivals-main">{activeHeroObj ? <HeroSpotlight hero={activeHeroObj} heroData={getHeroData(activeHeroObj.slug)} /> : <div className="rivals-select-prompt">← Select a hero</div>}</div>
          </div>
        </div>
      )}
    </div>
  );
}
