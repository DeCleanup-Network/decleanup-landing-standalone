/* global React */
// ===========================
// Shared primitives & nav
// ===========================
const { useState, useEffect, useRef } = React;

// ---- Brand source of truth (item 01, 02 + name rules) ----
const BRAND = {
  name: "DeCleanup Network",
  app: {
    rewards: "DeCleanup Rewards",
    dapp: "DeCleanup dApp",
    platform: "DeCleanup platform",
    mini: "DeCleanup mini app",
  },
};

const TOKENS = {
  base: { symbol: "$bDCU", chain: "Base",  color: "#0052FF" },
  celo: { symbol: "$cDCU", chain: "Celo",  color: "#FAFF00" },
};

const CDCU_GOVERNANCE = {
  participate: "250 $cDCU unlocks governance participation",
  full: "500 $cDCU unlocks full governance participation",
};

const LINKS = {
  social: {
    x: "https://x.com/decleanupnet",
    instagram: "https://www.instagram.com/decleanupnet/",
    farcaster: "https://farcaster.xyz/decleanupnet",
    handle: "@decleanupnet",
  },
  support: {
    email: "support@decleanup.net",
    mailto: "mailto:support@decleanup.net",
    mailtoInquiry: "mailto:support@decleanup.net?subject=DeCleanup%20Network%20inquiry",
  },
  cDCU: {
    contract: "0x34d66e9552e9dc23a24eca13bb1f8f71f4b9bfc1",
    celoscan: "https://celoscan.io/token/0x34d66e9552e9dc23a24eca13bb1f8f71f4b9bfc1",
    governance: "https://app.gardens.fund/gardens/42220/0x6068dfc4f2aeca09d8d5845896f3aa76d0fe6960",
    governanceTiers: CDCU_GOVERNANCE,
  },
};

const GLOSSARY = {
  "Field Ledger": "A live, onchain record of cleanup events that have been verified by the DeCleanup Network. Each entry includes location, timestamp, and proof of work.",
  "Protocol V2":  "The second version of DeCleanup Network's verification and reward protocol. V2 adds dual-chain support (Base + Celo), Hypercert-based impact reports, and onchain governance.",
  "DMRV":         "Digital Monitoring, Reporting, and Verification. The system that turns a real-world cleanup action into a tamper-proof digital record.",
  "$bDCU":        "The Base network reward token earned by completing verified cleanups in the DeCleanup app on Base.",
  "$cDCU":        "The Celo proof token (contract 0x34d6…9bfc1) earned through verified cleanups on the DeCleanup dApp. Holders vote on funding via Gardens on Celo.",
  "Hypercert":    "An onchain impact certificate that records a contributor's verified environmental work. Permanent, transferable proof of cleanup participation.",
  "onchain":      "Data or transactions recorded directly on a blockchain. One word, no hyphen.",
  "Pilot Partner":"An organization that participated in DeCleanup Network's 2024 testing phase. Current partners: HEM Japan and Pestathon (Nigeria).",
};

// Feature flag: fallback default until the live fetch resolves
const IMPACT_LIVE = false;

// Public impact API (read-only, CORS open). Callers show a loading state until the
// fetch settles, then live metrics/feed or empty — never pilot placeholders.
const IMPACT_API_BASE = "https://dapp.decleanup.net";
function useImpactStats() {
  const [state, setState] = useState({ loading: true, live: false, metrics: null, cleanups: null });
  useEffect(() => {
    let cancelled = false;
    const getJSON = (url) =>
      fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([
      getJSON(`${IMPACT_API_BASE}/api/impact/global`),
      getJSON(`${IMPACT_API_BASE}/api/impact/cleanups?limit=12`),
    ]).then(([global, feed]) => {
      if (cancelled) return;
      const metrics = global && global.metrics ? global.metrics : null;
      const items = feed && Array.isArray(feed.items) ? feed.items : null;
      const live = !!(metrics && Number(metrics.total_cleanups_verified) > 0);
      setState({ loading: false, live, metrics, cleanups: items });
    });
    return () => { cancelled = true; };
  }, []);
  return state;
}

// Tooltip-wrapped glossary term (item 01, 02). Click toggles on mobile, hover/focus on desktop.
function Term({ children, term, position = "down-left", showQ = true, color }) {
  // Click opens an explanation in a centered modal (same proven pattern as StartModal),
  // portaled to <body> so it is immune to scroll position, focus-scroll, and any
  // transformed/overflow ancestor — the previous inline tooltip jumped/clipped on mobile.
  const [open, setOpen] = useState(false);
  const def = GLOSSARY[term] || "";

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <React.Fragment>
      <span
        className="term"
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={open ? "true" : "false"}
        style={color ? { color } : undefined}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } }}
      >
        {children}
        {showQ && <span className="term-q" aria-hidden="true">?</span>}
        {/* Desktop hover preview only (gated to hover-capable pointers in CSS). */}
        <span className="term-tip" aria-hidden="true">
          <span className="term-tip-head">{term}</span>
          {def}
        </span>
      </span>
      {open && ReactDOM.createPortal(
        <div className="modal-back" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label={term}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
              <span className="meta" style={{ color: "var(--green)" }}>{term}</span>
              <button onClick={() => setOpen(false)} aria-label="Close" style={{ background: "transparent", border: "none", color: "var(--ink-mute)", cursor: "pointer", padding: 4, fontSize: 22, lineHeight: 1, marginTop: -2 }}>×</button>
            </div>
            <p className="serif" style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: "var(--ink)" }}>{def}</p>
          </div>
        </div>,
        document.body
      )}
    </React.Fragment>
  );
}


// Split-flap counter — counts up to `value` (string of digits or includes suffix glyphs).
// Triggers on viewport-enter via IntersectionObserver. Each digit cell rolls 0→9 then settles
// on the target. Static glyphs (+, em-dash, etc.) are rendered without animation.
function Splitflap({ value, className = "" }) {
  const target = String(value);
  const ref = useRef(null);
  const [armed, setArmed] = useState(false);
  const [displayValues, setDisplayValues] = useState(() => target.split("").map(() => 0));

  // Trigger when scrolled into view (only once)
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          setArmed(true);
          io.disconnect();
        }
      });
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // Reduced-motion: snap straight to final value
  useEffect(() => {
    if (!armed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayValues(target.split("").map((c) => (/\d/.test(c) ? Number(c) : c)));
      return;
    }
    // Roll each digit cell to its target index. The CSS transition handles the visual.
    // Stagger per cell for that mechanical chain feel.
    const finals = target.split("").map((c) => (/\d/.test(c) ? Number(c) : c));
    finals.forEach((v, i) => {
      // Add full revolutions so a cell rolls past 0..9 even if final == 0
      if (typeof v === "number") {
        const revs = 2 + i; // outer cells spin longer for satisfying cascade
        setTimeout(() => {
          setDisplayValues((prev) => {
            const next = [...prev];
            next[i] = v + revs * 10;
            return next;
          });
        }, i * 90);
      } else {
        setDisplayValues((prev) => {
          const next = [...prev];
          next[i] = v;
          return next;
        });
      }
    });
  }, [armed, target]);

  return (
    <span ref={ref} className={`splitflap ${className}`} aria-label={target}>
      {target.split("").map((ch, i) => {
        const isDigit = /\d/.test(ch);
        if (!isDigit) {
          // Static glyph (+, —, em-dash). Green if +.
          return (
            <span key={i} className={`splitflap-cell static ${ch === "+" ? "splitflap-accent" : ""}`}>
              <span>{ch}</span>
            </span>
          );
        }
        const targetVal = displayValues[i];
        // Strip is 0..9 repeated enough times that any revolution count lands on a real digit
        const strip = [];
        const repeats = 6;
        for (let r = 0; r < repeats; r++) for (let d = 0; d < 10; d++) strip.push(d);
        return (
          <span key={i} className="splitflap-cell" aria-hidden>
            <span className="splitflap-strip" style={{ "--target": targetVal }}>
              {strip.map((d, k) => <span key={k}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

// Live REC timecode — pulsing red REC chip + ticking HH:MM:SS. Renders inside a
// .photo overlay; sells the field-camera personality of the brand.
function RecTimestamp({ className = "", style = {} }) {
  const [time, setTime] = useState(() => formatNow());
  useEffect(() => {
    const id = setInterval(() => setTime(formatNow()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={`rec-stamp ${className}`} style={style}>
      <span className="rec-chip" aria-label="Recording indicator">
        <span className="rec-dot" />
        REC
      </span>
      <span className="rec-time mono">{time}</span>
    </div>
  );
}
function formatNow() {
  const t = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
}

// Resource resolver — supports both dev (relative paths) and inline-bundled standalone
// where window.__resources maps original path → blob URL.
function img(path) {
  if (typeof window !== "undefined" && window.__resources) {
    // Try several lookups: full path, basename, and various id variants
    const direct = window.__resources[path];
    if (direct) return direct;
    const base = path.split("/").pop();
    if (window.__resources[base]) return window.__resources[base];
    const id = base.replace(/\.[^.]+$/, "").replace(/[^a-z0-9]/gi, "");
    if (window.__resources[id]) return window.__resources[id];
  }
  return path;
}

function Chip({ children, amber, mono }) {
  return (
    <span className={`chip ${amber ? "amber" : ""}`}>
      <span className="dot"></span>
      <span className={mono ? "mono" : ""}>{children}</span>
    </span>
  );
}

function Tag({ children }) {
  return <span className="meta">{children}</span>;
}

function MetaLine({ label, value, mono }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, padding: "8px 0", borderBottom: "1px dashed var(--line)" }}>
      <span className="meta" style={{ flexShrink: 0 }}>{label}</span>
      <span className={mono ? "mono" : ""} style={{ fontSize: 13, color: "var(--ink)", textAlign: "right" }}>{value}</span>
    </div>
  );
}

// Nav
function Nav({ onLaunch, onGuide, palette, onTogglePalette }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoSpin, setLogoSpin] = useState(0);
  const triggerLogo = (ev) => {
    // Easter egg — only fire when already at top of page (so animation isn't
    // wasted while the page is scrolling away). Doesn't block the anchor jump.
    if (window.scrollY < 100) setLogoSpin((n) => n + 1);
  };
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Lock body scroll when menu is open + close on Esc
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  const closeMenu = () => setMenuOpen(false);
  const openGuide = () => {
    closeMenu();
    if (onGuide) onGuide();
  };
  const isDark = palette !== "kraft";
  const navLinks = [
    ["Home", "/"],
    ["Litepaper", "/litepaper"],
    ["Tokenomics", "/tokenomics"],
    ["Theory of Change", "/toc"],
    ["SDG", "/sdg"],
    ["Investors", "/investors"],
  ];
  return (
    <nav className="nav" style={{ borderBottomColor: scrolled || menuOpen ? "var(--line)" : "transparent" }}>
      <div className="nav-inner">
        <a href="/" onClick={(e) => { triggerLogo(e); closeMenu(); }} className="brand-lockup" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "var(--ink)" }}>
          <img
            key={logoSpin}
            src={img("public/brand/logo-icon.png")}
            alt=""
            className={logoSpin > 0 ? "logo-icon logo-icon-pop" : "logo-icon"}
            width={30}
            height={30}
            style={{ display: "block", borderRadius: 7 }}
          />
          <img src={img("public/brand/logo-wordmark.png")} alt="DeCleanup Network" className="logo-wordmark" height={20} style={{ width: "auto" }} />
          <span className="plakat logo-wordmark-text" style={{ fontSize: 22, letterSpacing: "0.02em" }}>DeCleanup<span style={{ color: "var(--ink-faint)" }}>.Net</span></span>
        </a>
        <div className="nav-links">
          {navLinks.map(([label, href]) => (
            <a key={href} className="nav-link" href={href}>{label}</a>
          ))}
          <button type="button" className="nav-link" onClick={openGuide} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}>
            User Guide
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={onTogglePalette}
            aria-label={isDark ? "Switch to Kraft Paper (light)" : "Switch to Field Dark"}
            title={isDark ? "Switch to Kraft Paper" : "Switch to Field Dark"}
            style={{
              width: 44, height: 44,
              display: "grid", placeItems: "center",
              background: "transparent",
              border: "1px solid var(--line)",
              borderRadius: 8,
              cursor: "pointer",
              color: "var(--ink)",
              transition: "border-color 0.15s, background 0.15s",
            }}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--ink)"}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--line)"}
          >
            {isDark ? (
              // Sun icon (we're dark → click to go light)
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4"/>
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
              </svg>
            ) : (
              // Moon icon (we're light → click to go dark)
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            )}
          </button>
          <button className="btn btn-primary btn-compact nav-cta" onClick={onLaunch}>
            <span className="nav-cta-full">Launch App</span>
            <span className="nav-cta-short">Launch</span>
          </button>
          {/* Mobile hamburger — hidden >860px via CSS */}
          <button
            className="nav-hamburger"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span className={`hamburger-icon ${menuOpen ? "open" : ""}`} aria-hidden="true">
              <span></span><span></span><span></span>
            </span>
          </button>
        </div>
      </div>

      {/* Mobile slide-down panel */}
      <div
        id="mobile-menu"
        className={`nav-mobile-panel ${menuOpen ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        hidden={!menuOpen}
      >
        <div className="nav-mobile-inner">
          {navLinks.map(([label, href]) => (
            <a key={href} className="nav-mobile-link" href={href} onClick={closeMenu}>
              <span>{label}</span>
            </a>
          ))}
          <button type="button" className="nav-mobile-link" onClick={openGuide} style={{ width: "100%", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}>
            <span>User Guide</span>
          </button>
        </div>
        <div className="nav-mobile-foot">
          <button
            className="btn btn-primary"
            style={{ width: "100%", marginBottom: 14 }}
            onClick={() => { closeMenu(); onLaunch(); }}
          >
            Launch App
          </button>
          <span className="meta">DECLEANUP NETWORK · OPEN-SOURCE · MIT</span>
        </div>
      </div>
      {/* Click-outside scrim */}
      {menuOpen && <div className="nav-scrim" onClick={closeMenu} aria-hidden="true" />}
    </nav>
  );
}

// Modal — Launch / Start Cleaning: one dApp, pick network
function StartModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="start-modal-title">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <div>
            <div className="meta" style={{ marginBottom: 6 }}>DECLEANUP · ONE APP</div>
            <h2 id="start-modal-title" className="plakat" style={{ fontSize: 32, margin: 0, letterSpacing: "0.01em" }}>Where do you want to clean?</h2>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "transparent", border: "none", color: "var(--ink-mute)", cursor: "pointer", padding: 6, fontSize: 20 }}>×</button>
        </div>
        <p style={{ fontFamily: "var(--f-sans)", color: "var(--ink-mute)", fontSize: 15, marginTop: 12, marginBottom: 22, lineHeight: 1.45 }}>
          Pick the network that fits you.
        </p>
        <div className="start-modal-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <NetworkChoice
            href="https://dapp.decleanup.net/?chain=base"
            logo="public/base-mark.svg"
            name="Base"
            accent="#0052FF"
            logoFilter="brightness(0) invert(1)"
            points={[
              "Simple cleanup submission path",
              "Community verification · claim tokens and level",
              "Accept donations",
            ]}
          />
          <NetworkChoice
            href="https://dapp.decleanup.net/?chain=celo"
            logo="public/celo-mark.svg"
            name="Celo"
            accent="#FAFF00"
            logoFilter="none"
            points={[
              "Full participation",
              "Advanced cleanup submission · AI and human verification",
              "Impact portfolio · Hypercerts · governance",
              "Sponsorship campaigns · donate to organizers",
            ]}
          />
          <NetworkChoice
            href="https://dapp.decleanup.net/?chain=robinhood"
            logo="public/robinhood-feather.svg"
            name="Robinhood Chain"
            accent="#CCFF00"
            badge="TESTNET"
            wide
            logoFilter="none"
            points={[
              "Experiment",
              "Community verification · demo reward token",
            ]}
          />
        </div>
        <p className="meta" style={{ marginTop: 20, textAlign: "center" }}>OPENS DAPP.DECLEANUP.NET</p>
      </div>
    </div>
  );
}

function NetworkChoice({ href, logo, name, accent, points, badge, wide, logoFilter }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="network-choice"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        padding: "18px 16px",
        border: "1px solid var(--line)",
        borderRadius: 12,
        color: "var(--ink)",
        textDecoration: "none",
        background: "var(--bg-elev-2)",
        transition: "border-color 0.15s, background 0.15s",
        position: "relative",
        overflow: "hidden",
        minHeight: 148,
        gridColumn: wide ? "1 / -1" : undefined,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = accent; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--line)"; }}
    >
      <div style={{
        position: "absolute", top: 0, right: 0,
        width: 88, height: 88,
        background: `linear-gradient(225deg, ${accent} 0%, transparent 65%)`,
        opacity: 0.18,
        pointerEvents: "none",
      }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, position: "relative", flexWrap: "wrap" }}>
        <span style={{
          width: 36, height: 36, borderRadius: 8,
          background: accent,
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}>
          {logo ? (
            <img
              src={img(logo)}
              alt=""
              width={22}
              height={22}
              style={{
                display: "block",
                objectFit: "contain",
                filter: logoFilter || "none",
              }}
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
          ) : null}
        </span>
        <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: "0.01em" }}>{name}</div>
        {badge && (
          <span style={{
            marginLeft: "auto",
            fontFamily: "var(--f-mono)",
            fontSize: 9,
            letterSpacing: "0.14em",
            padding: "3px 7px",
            borderRadius: 3,
            border: "1px solid color-mix(in oklch, var(--yellow) 45%, transparent)",
            color: "var(--yellow)",
            fontWeight: 700,
          }}>{badge}</span>
        )}
      </div>
      <ul style={{
        margin: 0, padding: 0, listStyle: "none",
        display: "flex", flexDirection: "column", gap: 6,
        position: "relative",
      }}>
        {points.map((p) => (
          <li key={p} style={{
            fontFamily: "var(--f-sans)",
            fontSize: 13,
            color: "var(--ink-mute)",
            lineHeight: 1.35,
          }}>{p}</li>
        ))}
      </ul>
      <div style={{
        marginTop: "auto",
        fontFamily: "var(--f-mono)",
        fontSize: 10,
        letterSpacing: "0.14em",
        color: "var(--ink-dim)",
        position: "relative",
      }}>OPEN →</div>
    </a>
  );
}

// Modal — User Guide chain picker (Base mini flow vs Celo full dApp)
function GuideModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="guide-modal-title">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <div>
            <div className="meta" style={{ marginBottom: 6 }}>USER GUIDE · CHOOSE CHAIN</div>
            <h2 id="guide-modal-title" className="plakat" style={{ fontSize: 32, margin: 0, letterSpacing: "0.01em" }}>Which guide do you need?</h2>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "transparent", border: "none", color: "var(--ink-mute)", cursor: "pointer", padding: 6, fontSize: 20 }}>×</button>
        </div>
        <p style={{ fontFamily: "var(--f-sans)", color: "var(--ink-mute)", fontSize: 15, marginTop: 12, marginBottom: 20, lineHeight: 1.45 }}>
          Base is the simple path. Celo is full participation. Robinhood Chain is a testnet experiment.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          <ChoiceLink
            href="/public/guides/base.html"
            label="Base guide"
            sub="Simple submission · community verify · tokens and level"
            logo="public/base-mark.svg"
            logoFilter="brightness(0) invert(1)"
            tagColor="#0052FF"
            external={false}
          />
          <ChoiceLink
            href="/public/guides/celo.html"
            label="Celo guide"
            sub="Full app · AI and human verify · Hypercerts · governance"
            logo="public/celo-mark.svg"
            logoFilter="none"
            tagColor="#FAFF00"
            external={false}
          />
          <ChoiceLink
            href="/public/guides/robinhood.html"
            label="Robinhood Chain guide"
            sub="Testnet experiment · community verify · demo $rDCU"
            logo="public/robinhood-feather.svg"
            logoFilter="none"
            tagColor="#CCFF00"
            external={false}
          />
        </div>
        <p className="meta" style={{ marginTop: 20, textAlign: "center" }}>OPENS THE MATCHING GUIDE</p>
      </div>
    </div>
  );
}

function ChoiceLink({ href, label, sub, tag, tagColor, logo, logoFilter, external = true }) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "14px 16px",
      border: "1px solid var(--line)",
      borderRadius: 10,
      color: "var(--ink)",
      textDecoration: "none",
      background: "var(--bg-elev-2)",
      transition: "border-color 0.15s, background 0.15s",
    }}
    onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--green)"}
    onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--line)"}>
      <div>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{label}</div>
        <div style={{ color: "var(--ink-dim)", fontSize: 12, marginTop: 2 }}>{sub}</div>
      </div>
      {logo ? (
        <span style={{
          width: 32, height: 32, borderRadius: 8,
          background: tagColor || "var(--bg-elev)",
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}>
          <img
            src={img(logo)}
            alt=""
            width={20}
            height={20}
            style={{ display: "block", objectFit: "contain", filter: logoFilter || "none" }}
          />
        </span>
      ) : (
        <div style={{
          fontFamily: "var(--f-mono)",
          fontSize: 9, letterSpacing: "0.16em",
          padding: "3px 6px", borderRadius: 3,
          background: tagColor, color: "#0a0a0a",
          fontWeight: 700,
        }}>{tag}</div>
      )}
    </a>
  );
}

// Section header helper — "marker / title / kicker"
function SectionHead({ marker, title, lede, align = "left" }) {
  return (
    <div style={{ textAlign: align, marginBottom: 48, maxWidth: align === "center" ? 760 : "none", marginLeft: align === "center" ? "auto" : 0, marginRight: align === "center" ? "auto" : 0 }}>
      <div className="meta" style={{ marginBottom: 18, display: "flex", justifyContent: align === "center" ? "center" : "flex-start", alignItems: "center", gap: 12 }}>
        <span style={{ width: 24, height: 1, background: "var(--green)" }}></span>
        <span>{marker}</span>
      </div>
      <h2 className="plakat scan-in" style={{ fontSize: "clamp(36px, 5.5vw, 68px)", margin: 0, marginBottom: lede ? 18 : 0, letterSpacing: "-0.02em", lineHeight: 0.95 }}>
        {title}
      </h2>
      {lede && (
        <p className="serif" style={{ fontSize: "clamp(18px, 1.6vw, 22px)", color: "var(--ink-mute)", margin: 0, lineHeight: 1.4, maxWidth: align === "center" ? "none" : 640 }}>
          {lede}
        </p>
      )}
    </div>
  );
}

Object.assign(window, { Chip, Tag, MetaLine, Nav, StartModal, GuideModal, ChoiceLink, SectionHead, img, Term, Splitflap, RecTimestamp, BRAND, TOKENS, LINKS, CDCU_GOVERNANCE, GLOSSARY, IMPACT_LIVE, useImpactStats });
