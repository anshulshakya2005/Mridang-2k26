import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import "./ComingSoon.css";

/* ── Coming Soon ──────────────────────────────────────────────────
   Shown in place of any section whose feature flag is disabled.
   The `sectionName` prop controls the label chip and title accent.
   ─────────────────────────────────────────────────────────────── */
export default function ComingSoon({ sectionName = "This Section" }) {
  return (
    <>
      <Navbar />

      <main className="coming-soon-page">
        {/* Noise overlay */}
        <div className="coming-soon-noise" aria-hidden="true" />

        {/* Floating particles */}
        <div className="coming-soon-particles" aria-hidden="true">
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
          <span className="coming-soon-particle" />
        </div>

        {/* Mandala-style decorative ring */}
        <div className="coming-soon-mandala" aria-hidden="true" />

        {/* Content */}
        <div className="coming-soon-content">
          <span className="coming-soon-label">
            <span className="coming-soon-label-dot" />
            {sectionName}
          </span>

          <h1 className="coming-soon-title">
            <span className="coming-soon-title-main">Coming Soon</span>
            <span className="coming-soon-title-accent">Stay Tuned</span>
          </h1>

          <p className="coming-soon-desc">
            We&rsquo;re crafting something extraordinary for Mridang 2k26.
            This section is under construction and will be unveiled shortly.
          </p>

          <div className="coming-soon-divider" />

          <Link to="/" className="coming-soon-cta">
            Back to Home
            <span className="coming-soon-cta-arrow">
              <ArrowRight size={18} strokeWidth={2.5} />
            </span>
          </Link>
        </div>

        {/* Bottom decorative line */}
        <div className="coming-soon-bottom-line" aria-hidden="true" />
      </main>

      <Footer showCountdown={false} />
    </>
  );
}
