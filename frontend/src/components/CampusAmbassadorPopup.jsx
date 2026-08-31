import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Award, CheckCircle2, Sparkles, Trophy, Users, X } from "lucide-react";
import { useScrollLock } from "../hooks/useScrollLock";
import "./CampusAmbassadorPopup.css";

const PERKS = [
  { icon: Trophy, title: "Earn points", text: "Complete verified outreach tasks and climb the ambassador leaderboard." },
  { icon: Users, title: "Build your network", text: "Collaborate with student coordinators and ambassadors from other campuses." },
  { icon: Sparkles, title: "Gain recognition", text: "Represent Mridang and build real leadership and communication experience." },
];

export default function CampusAmbassadorPopup({ mobile = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showTrigger, setShowTrigger] = useState(true);
  const anchorRef = useRef(null);
  const navigate = useNavigate();
  const titleId = useId();
  useScrollLock(isOpen);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowTrigger(entry.isIntersecting),
      { threshold: 0.08 }
    );
    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  const apply = () => {
    setIsOpen(false);
    navigate("/campus-ambassador/apply");
  };

  return (
    <>
      <span ref={anchorRef} className="ca-popup-anchor" aria-hidden="true" />
      {showTrigger && createPortal(
        <button
          type="button"
          className={`ca-float-trigger${mobile ? " is-mobile" : ""}`}
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
        >
          <span className="ca-float-trigger-icon"><Award size={mobile ? 15 : 18} /></span>
          <span className="ca-float-trigger-copy"><small>Applications open</small><strong>Campus Ambassador</strong></span>
          <ArrowRight className="ca-float-trigger-arrow" size={mobile ? 15 : 17} strokeWidth={2.4} />
        </button>,
        document.body
      )}

      {isOpen && createPortal(
        <div className="ca-popup-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setIsOpen(false)}>
          <section className="ca-popup-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <button type="button" className="ca-popup-close" onClick={() => setIsOpen(false)} aria-label="Close Campus Ambassador overview"><X size={20} /></button>
            <div className="ca-popup-heading-icon"><Award size={25} /></div>
            <p className="ca-popup-eyebrow">MRIDANG 2K26</p>
            <h2 id={titleId}>Become a Campus Ambassador</h2>
            <p className="ca-popup-lead">Be the face of Mridang at your college. Build excitement, grow the community and complete creative outreach challenges.</p>
            <div className="ca-popup-perks">
              {PERKS.map(({ icon: Icon, title, text }) => <article key={title}><span><Icon size={18} /></span><div><h3>{title}</h3><p>{text}</p></div></article>)}
            </div>
            <div className="ca-popup-role"><CheckCircle2 size={17} /><span>Promote verified updates, encourage participation and submit task proof through your dashboard.</span></div>
            <button type="button" className="ca-popup-apply" onClick={apply}>Apply now <ArrowRight size={18} /></button>

            {/* Portal sign-in, reachable WITHOUT applying.
                Student coordinators are created directly by an organiser and have no
                site account, no application and no ambassadorStatus — so every other
                route into the portal (the profile menu, the application page button)
                is invisible to them. Without this they could only reach the portal by
                typing the URL. Approved ambassadors can use it too.

                A plain anchor with target="_blank" because the portal is a separate
                per-tab session; rel stops the new tab getting a window.opener. */}
            <p className="ca-popup-signin">
                Already an ambassador or a student coordinator?{" "}
                <a href="/campus-ambassador" target="_blank" rel="noopener noreferrer">Sign in to the portal</a>
            </p>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
