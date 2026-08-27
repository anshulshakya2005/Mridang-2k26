import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut, User as UserIcon } from "lucide-react";
import logoImg from "../assets/mr.webp";
import titleImg from "../assets/titles.svg";
import { Button } from "./ui/Button";
import AuthModal from "./AuthModal";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = [
 { label: "Schedule", target: "schedule", isRoute: true },
  { label: "Events", target: "events", isRoute: true },
  { label: "Sponsors", target: "sponsors" },
  { label: "Merch", target: "merch" },
  { label: "Our Team", target: "teams" },
  { label: "About Us", target: "about" },
];

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signup');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close the profile dropdown when clicking outside it
  useEffect(() => {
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
  }, []);

  const handleLogout = async () => {
    setIsProfileMenuOpen(false);

    try {
      await logout();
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

  return (
    <>
      <AuthModal 
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authMode}
      />
      <nav
        className="nav-gutter fixed left-0 right-0 z-[100] flex justify-center"
        style={{ top: "15px" }}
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
        <div className="flex-1 min-w-0 flex items-center gap-4 lg:gap-6">
            <Link
              to="/"
              className="transition-transform duration-200 hover:scale-105 active:scale-95"
            >
              <img
                src={logoImg}
                alt="Mridang"
                className="h-12 lg:h-14 w-auto object-contain"
                draggable="false"
              />
            </Link>
            <a
              href="#"
              className="transition-transform duration-200 hover:scale-105 active:scale-95"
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
        <div
          className={`hidden lg:flex gradient-ring nav-menu-capsule ${isScrolled ? "scrolled-capsule" : ""}`}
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

        {/* ── Right: SIGN UP button, or profile badge when logged in ── */}
        <div className="hidden lg:flex flex-1 min-w-0 justify-end">
          {user ? (
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 h-9 pl-2 pr-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/30 text-white transition-colors"
              >
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white/90 text-[#1a0a10] text-[13px] font-bold uppercase">
                  {user.name?.charAt(0) || <UserIcon size={14} />}
                </span>
                <span className="text-[13px] font-[650] max-w-[120px] truncate">
                  {user.name}
                </span>
              </button>

              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-xl bg-[#1a0a10]/95 backdrop-blur-xl border border-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.5)] overflow-hidden">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-[14px] font-[600] text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button onClick={() => openAuthModal('signup')}>
              <Button variant="register">
                SIGN UP
              </Button>
            </button>
          )}
        </div>
      </div>
    </nav>
    </>
  );
}
