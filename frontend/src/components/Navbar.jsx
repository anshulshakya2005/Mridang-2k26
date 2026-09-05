import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Award,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Clock3,
  ExternalLink,
  LogOut,
  Menu,
  RotateCcw,
  User as UserIcon,
  X,
} from "lucide-react";
import logoImg from "../assets/mr.webp";
import titleImg from "../assets/titles.svg";
import { Button } from "./ui/Button";
import AuthModal from "./AuthModal";
import { useAuth } from "../context/AuthContext";
import { useScrollLock } from "../hooks/useScrollLock";

const NAV_LINKS = [
 { label: "Schedule", target: "schedule", isRoute: true },
  { label: "Events", target: "events", isRoute: true },
  { label: "Sponsors", target: "sponsors",isRoute:true },
  { label: "Merch", target: "merch", isRoute: true },
  { label: "Accommodation", target: "accommodation", isRoute: true },
  { label: "Our Team", target: "teams",isRoute:true },
];

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  /* 'login' is the default because both navbar entry points open the modal there;
     the modal's own reset falls back to this value, so a stale 'signup' here would
     resurface on reopen. */
  const [authMode, setAuthMode] = useState('login');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const ambassadorStatus = user?.ambassadorStatus || "NONE";
  const ambassadorPortalActive = Boolean(user?.ambassadorPortalActive);
  const profileMenuRef = useRef(null);

  /* Lock body scroll while the drawer is open, so a swipe over the overlay
     doesn't scroll the page behind it. The previous value is restored rather
     than hardcoding "auto" — the app sets overflow-x on body, and clobbering it
     would drop that. */
  /* Shared reference-counted lock. This previously captured the CURRENT overflow
     and restored it on close, which was the actual bug behind the page getting
     stuck: if the drawer opened while the auth modal was already open it
     captured "hidden", then wrote "hidden" back on close and nothing ever
     cleared it. The page stayed frozen until some other overlay's cleanup
     happened to reset it — hence "doesn't scroll until I click a button". */
  useScrollLock(isDrawerOpen);

  /* Escape closes the drawer — expected for any modal-style overlay, and the
     only keyboard route out for users not using touch. */
  useEffect(() => {
    if (!isDrawerOpen) return;

    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isDrawerOpen]);

  /* Close on navigation, so the drawer never stays open behind a new page. */
  useEffect(() => {
    setIsDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  /* Close the profile dropdown when clicking outside it.

     Gated on isProfileMenuOpen: this used to mount on [] and so stayed attached
     to the document for the entire page lifetime, running a ref check on every
     mousedown anywhere on the site even though it can only ever do something
     while the menu is open. The Escape effect above already gates this way. */
  useEffect(() => {
    if (!isProfileMenuOpen) return undefined;

    const handleClickOutside = (e) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target)
      ) {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () =>
      document.removeEventListener("mousedown", handleClickOutside);
  }, [isProfileMenuOpen]);

  const handleLogout = async () => {
    setIsProfileMenuOpen(false);

    try {
      await logout();
    } catch {
      /* Swallowed deliberately. try/finally with no catch left the rejection
         unhandled: authApi's logout throws on a failed request, and this runs
         from a click handler, so the rejection escaped as an unhandled promise
         rejection with nothing to catch it.

         There is nothing useful to show the user either way - AuthContext has
         already cleared local auth state, so they ARE signed out on this device,
         and the navigate below still runs. A failed server-side logout is the
         server's problem, not something to block the user on. */
    } finally {
      navigate("/");
    }
  };

  const scrollTo = (e, id) => {
    e.preventDefault();
    if (location.pathname !== "/") {
      navigate(`/#${id}`);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  /* Brand lockup click. Already on "/" the <Link> would re-navigate to the
     same path, which changes nothing — so ScrollToTop's effect never re-runs
     and the page stays put. Handle that case here; from any other route let
     the Link navigate and ScrollToTop resets the offset. */
  const handleBrandClick = (e) => {
    if (location.pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const isActiveLink = (link) => {
    if (link.isRoute) {
      return location.pathname === `/${link.target}`;
    }
    return false;
  };

  const openAuthModal = (mode) => {
    setAuthMode(mode);
    setIsAuthModalOpen(true);
  };

  /* Anchor links from inside the drawer. The drawer must close first: while it's
     open the body has overflow:hidden, and scrollIntoView can't scroll a locked
     body. Closing is a state update, so the actual scroll is deferred to the
     next frame — by then the lock is released. */
  const drawerScrollTo = (e, id) => {
    e.preventDefault();
    setIsDrawerOpen(false);

    if (location.pathname !== "/") {
      navigate(`/#${id}`);
      return;
    }

    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    });
  };

  const handleDrawerLogout = async () => {
    setIsDrawerOpen(false);

    try {
      await logout();
    } catch {
      /* Same as handleLogout above: local state is already cleared, so a failed
         request must not surface as an unhandled rejection. */
    } finally {
      navigate("/");
    }
  };

  /* The portal opens in a NEW TAB; the application page navigates normally.
     The portal is a separate workspace with its own session, and its session is
     per-tab (see campusAmbassadorApi), so replacing the current tab would discard
     wherever the user was on the public site to reach it.

     noopener,noreferrer because window.open otherwise hands the new tab a live
     `window.opener` reference back to this one. */
  const openAmbassadorRoute = (path, mobile = false) => {
    setIsProfileMenuOpen(false);
    if (mobile) setIsDrawerOpen(false);

    if (path === "/campus-ambassador") {
      window.open(path, "_blank", "noopener,noreferrer");
      return;
    }

    navigate(path);
  };

  const AmbassadorMenu = ({ mobile = false }) => {
    const actionClass = `nav-profile-action${mobile ? " nav-profile-action-mobile" : ""}`;
    /* `hint` is an explicit override because the fallback text is derived from the
       path, and two different actions now point at /campus-ambassador — the
       ambassador's own dashboard and the coordinator sign-in. */
    const action = (Icon, label, path, tone = "gold", hint) => (
      <button
        type="button"
        className={actionClass}
        onClick={() => openAmbassadorRoute(path, mobile)}
      >
        <span className={`nav-profile-action-icon is-${tone}`}>
          <Icon size={16} />
        </span>
        <span className="nav-profile-action-copy">
          <strong>{label}</strong>
          <small>{hint || (path === "/campus-ambassador" ? "Dashboard, tasks and leaderboard" : "View and manage your application")}</small>
        </span>
        <span className="nav-profile-action-arrow" aria-hidden="true">
          <ChevronRight size={19} strokeWidth={2.8} />
        </span>
      </button>
    );

    return <div className={`nav-profile-section${mobile ? " is-mobile" : ""}`}>
      <p className="nav-profile-section-label">Campus Ambassador</p>

      {ambassadorStatus === "APPROVED" && <>
        <div className="nav-profile-ambassador">
          <span className="nav-profile-ambassador-icon"><Award size={18} /></span>
          <span className="nav-profile-ambassador-copy">
            <strong>@{user.ambassadorUsername || "ambassador"}</strong>
            <small>Approved ambassador</small>
          </span>
          <span className={`nav-profile-status ${ambassadorPortalActive ? "is-active" : "is-setup"}`}>
            {ambassadorPortalActive ? "Active" : "Setup"}
          </span>
        </div>
        {!ambassadorPortalActive && action(CheckCircle2, "Set portal credentials", "/campus-ambassador/apply", "rose")}
        {action(ExternalLink, ambassadorPortalActive ? "Open ambassador portal" : "Portal login", "/campus-ambassador")}
      </>}

      {ambassadorStatus === "PENDING" && action(Clock3, "Application pending", "/campus-ambassador/apply", "rose")}
      {ambassadorStatus === "REJECTED" && action(RotateCcw, "View application status", "/campus-ambassador/apply", "rose")}
      {ambassadorStatus === "NONE" && action(Award, "Apply for Campus Ambassador", "/campus-ambassador/apply")}

      {/* Coordinators are created directly by an organiser: they have no application
          and no ambassadorStatus, so none of the entries above ever appear for them.
          This is shown regardless of status — a coordinator may also hold an ordinary
          site account that has never applied. */}
      {ambassadorStatus !== "APPROVED" && action(ExternalLink, "Already a coordinator?", "/campus-ambassador", "gold", "Sign in to the campus portal")}
    </div>;
  };

  return (
    <>
      <AuthModal 
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authMode}
      />
      {/* zIndex is an INLINE style, not a z-[...] utility, and is set high
          enough to clear page-level chrome.

          Events.css and Schedule.css each stack their own headers, search bar
          and decorative layers (z-index up to 30). The bar is transparent, so
          when a page's own header overlaps this strip the hamburger can end up
          painted underneath it and read as missing. 200 puts the bar above all
          of that on every route. Inline because a fresh arbitrary utility can
          silently fail to generate, and the hamburger is the ONLY route to
          navigation on mobile — it must not depend on the JIT scanner. */}
      {/* pointerEvents: none on the <nav> itself, re-enabled on the interactive
          children below.

          This bar is `fixed left-0 right-0` at z-index 200 and 72px tall from
          top:15px, so it spans the FULL viewport width and covers roughly the
          top 87px of the page — including the empty space either side of the
          centred 1301px content box. Anything underneath that band was
          unreachable: the About collage's top-right tiles sit at top:0 and
          top:20.6% and never received hover, which is why two of the eight
          images had no grayscale-to-colour effect while the rest did.

          The logos, nav pill, SIGN UP button and hamburger each set
          pointer-events back to auto, so every real control still works. */}
      <nav
        className="nav-gutter fixed left-0 right-0 flex justify-center"
        style={{ top: "15px", zIndex: 200, pointerEvents: "none" }}
      >
      {/* Outer rectangle — Figma: 1301 x 72, top 15, opacity 1, sticky, centered.
          The spec's left:70 is the centering margin, not a hard offset:
          70 + 1301 + 70 = 1441, i.e. a 1440-wide frame. So it is centred rather
          than pinned left, which holds at any viewport width.

          Centring is done two ways on purpose, because this has broken twice:
            1. `flex justify-center` on the <nav> — does not depend on the child
               resolving a width, unlike mx-auto.
            2. maxWidth / height as INLINE STYLES, not Tailwind arbitrary values.
               An arbitrary value that fails to generate (bad syntax, or a class
               the JIT scanner misses) silently drops the constraint and the bar
               goes full-bleed or overflows. Inline styles always apply. */}
      {/* The bar itself stays fully transparent in every state — no fill, no
          backdrop blur. The scrolled treatment lives only on the centre pill
          (.scrolled-capsule), so the logos and Register button always sit
          directly on the page background. */}
      <div
        className="w-full flex items-center justify-between"
        style={{ maxWidth: "1301px", height: "72px" }}
      >
        {/* ── Left: Logos ──
            flex-1 here and on the Register group (rather than relying on
            justify-between) is what keeps the centre pill actually centred:
            equal side columns regardless of how wide the logos or the button
            render. Figma leaves 318 / 320 either side of it. */}
        {/* This column stays pointer-events-none — it's a flex-1 spacer roughly a
            third of the bar wide, so re-enabling it here would keep blocking the
            page beneath the empty space beside the logos. The two <Link>s opt
            back in individually, which is the smallest area that has to be
            clickable. */}
        <div className="flex-1 min-w-0 flex items-center gap-4 lg:gap-6">
            <Link
              to="/"
              onClick={handleBrandClick}
              className="pointer-events-auto transition-transform duration-200 hover:scale-105 active:scale-95"
            >
              <img
                src={logoImg}
                alt="Mridang"
                className="h-12 lg:h-14 w-auto object-contain"
                draggable="false"
              />
            </Link>
            <a
              href="https://www.bepurelyyou.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto transition-transform duration-200 hover:scale-105 active:scale-95"
            >
              <img
                src={titleImg}
                alt="Titles"
                className="h-6 lg:h-8 w-auto object-contain mt-1 hidden sm:block"
                draggable="false"
              />
            </a>
        </div>

        {/* ── Center: Nav links in bordered pill ── */}
        {/* The pill is a real visible surface, so the whole capsule opts back in. */}
        <div
          className={`pointer-events-auto hidden lg:flex gradient-ring nav-menu-capsule ${isScrolled ? "scrolled-capsule" : ""}`}
        >
          {NAV_LINKS.map((link) => (
            link.isRoute ? (
              <Link
                key={link.target}
                to={`/${link.target}`}
                className={`nav-menu-link ${isActiveLink(link) ? "nav-menu-link-active" : ""}`}
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.target}
                href={`#${link.target}`}
                onClick={(e) => scrollTo(e, link.target)}
                className="nav-menu-link"
              >
                {link.label}
              </a>
            )
          ))}
        </div>

        {/* ── Right: SIGN UP button, or profile badge when logged in ──
            Only the button/badge itself takes pointer events, not this flex-1
            column — the empty space to its left must stay transparent to clicks
            so the collage underneath keeps its hover. */}
        <div className="nav-side-group hidden lg:flex flex-1 min-w-0 justify-end">
          {user ? (
            <div className="nav-profile-wrap" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                className={`nav-profile-trigger${isProfileMenuOpen ? " is-open" : ""}`}
                aria-expanded={isProfileMenuOpen}
                aria-haspopup="menu"
              >
                <span className="nav-profile-avatar">
                  {user.name?.charAt(0) || <UserIcon size={14} />}
                </span>
                <span className="nav-profile-trigger-name">{user.name}</span>
                {ambassadorStatus === "APPROVED" && <Award size={14} className="nav-profile-trigger-award" />}
                <ChevronDown size={16} className="nav-profile-chevron" strokeWidth={2.5} aria-hidden="true" />
              </button>

              {isProfileMenuOpen && (
                <div className="nav-profile-menu" role="menu">
                  <div className="nav-profile-head">
                    <span className="nav-profile-head-avatar">
                      {user.name?.charAt(0) || <UserIcon size={20} />}
                    </span>
                    <span className="nav-profile-head-copy">
                      <small>My profile</small>
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </span>
                  </div>
                  <AmbassadorMenu />
                  <div className="nav-profile-logout-wrap">
                    <button type="button" onClick={handleLogout} className="nav-profile-logout" role="menuitem">
                      <span className="nav-profile-logout-icon"><LogOut size={16} /></span>
                      <span><strong>Log out</strong><small>Sign out of your Mridang account</small></span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Opens the modal on LOGIN rather than signup. Returning users are the
               common case, and the login view already offers a "Sign Up" switch, so
               new users lose nothing. */
            <Button variant="register" onClick={() => openAuthModal('login')}>
              LOGIN
            </Button>
          )}
        </div>

        {/* ── Right: hamburger (below lg only) ──
            The centre pill and SIGN UP button are both `hidden lg:flex`, so
            under lg the right side of the bar is empty — this fills it and is
            the only route to the nav links on a phone.

            flex-1 + justify-end mirrors the desktop right-hand group, keeping
            the logo left and this hard right. */}
        <div className="nav-side-group flex flex-1 min-w-0 justify-end lg:hidden">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="nav-burger"
            aria-label="Open navigation menu"
            aria-expanded={isDrawerOpen}
            aria-controls="mobile-nav-drawer"
          >
            <Menu size={26} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </nav>

    {/* ══════════ MOBILE NAV DRAWER ══════════
        Rendered outside <nav> so it isn't constrained by the bar's 1301px
        max-width or its height.

        Kept mounted and toggled with transforms rather than conditionally
        rendered, so it can animate both open AND closed — an unmounted element
        can't play an exit transition. */}
    <div className="lg:hidden">
      {/* Scrim. aria-hidden + tabIndex -1 because the close button and Escape
          already provide accessible ways out; exposing this as a second control
          would just add a stop for screen-reader users. */}
      <div
        className={`nav-drawer-scrim ${isDrawerOpen ? "is-open" : ""}`}
        onClick={() => setIsDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        id="mobile-nav-drawer"
        className={`nav-drawer ${isDrawerOpen ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        /* Hidden from the a11y tree and from tab order when closed — without
           this, a keyboard user would tab into off-screen links. */
        aria-hidden={!isDrawerOpen}
        {...(!isDrawerOpen && { inert: "" })}
      >
        <div className="nav-drawer-head">
          <div className="flex items-center gap-3">
            <img
              src={logoImg}
              alt="Mridang"
              className="h-10 w-auto object-contain"
              draggable="false"
            />
            <a
              href="https://www.bepurelyyou.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-transform duration-200 hover:scale-105 active:scale-95"
            >
              <img
                src={titleImg}
                alt="Titles"
                className="h-5 w-auto object-contain mt-0.5"
                draggable="false"
              />
            </a>
          </div>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            className="nav-burger"
            aria-label="Close navigation menu"
          >
            <X size={24} strokeWidth={2.2} />
          </button>
        </div>

        <nav aria-label="Mobile navigation" className="nav-drawer-links">
          {NAV_LINKS.map((link) => (
            link.isRoute ? (
              <Link
                key={link.target}
                to={`/${link.target}`}
                onClick={() => setIsDrawerOpen(false)}
                className={`nav-drawer-link ${isActiveLink(link) ? "is-active" : ""}`}
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.target}
                href={`#${link.target}`}
                onClick={(e) => drawerScrollTo(e, link.target)}
                className="nav-drawer-link"
              >
                {link.label}
              </a>
            )
          ))}
        </nav>

        {/* Auth lives in the drawer too, since the desktop SIGN UP button and
            profile badge are both hidden below lg. */}
        <div className="nav-drawer-foot">
          {user ? (
            <div className="nav-drawer-profile">
              <div className="nav-drawer-user">
                <span className="nav-drawer-avatar">
                  {user.name?.charAt(0) || <UserIcon size={15} />}
                </span>
                <span className="nav-drawer-user-copy">
                  <small>Signed in as</small>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </span>
              </div>
              <AmbassadorMenu mobile />
              <button
                type="button"
                onClick={handleDrawerLogout}
                className="nav-drawer-logout"
              >
                <span className="nav-profile-logout-icon"><LogOut size={17} /></span>
                <span><strong>Log out</strong><small>Sign out of your account</small></span>
              </button>
            </div>
          ) : (
            <Button
              variant="register"
              className="register-full-width w-full"
              onClick={() => {
                setIsDrawerOpen(false);
                openAuthModal("login");
              }}
            >
              LOGIN
            </Button>
          )}
        </div>
      </aside>
    </div>
    </>
  );
}
