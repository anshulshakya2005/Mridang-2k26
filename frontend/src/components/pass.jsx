import React, { useEffect, useState } from "react";
import Navbar from "../components/Navbar";

import day1Image from "../assets/pass/day1.png";
import day2Image from "../assets/pass/day2.png";
import day3Image from "../assets/pass/day3.png";
import Footer from "../components/Footer";

import AuthModal from "./AuthModal";
import PassCheckoutModal from "./PassCheckoutModal";
import { useAuth } from "../context/AuthContext";
import { getPassCatalogue } from "../lib/authApi";

import "./pass.css";

/* =========================================================
   DAY-WISE PASSES
========================================================= */

const passes = [
  {
    id: 1,
    day: "Day-1",
    title: "PRARAMBH",
    subtitle: "THE BEGINNING",
    image: day1Image,
    passes: [
      {
        /* Must match a key in backend/src/config/passCatalogue.js. The
           price beside it is for display only - the server resolves what
           actually gets charged from this id, so the two must agree. */
        passId: "prarambh-no-stay",
        price: "₹299",
        type: "Full Day",
      },
      {
        passId: "prarambh-stay",
        price: "₹469",
        type: "Full Day",
        extra: "with Stay",
      },
    ],
  },

  {
    id: 2,
    day: "Day-2",
    title: "JUNOON",
    subtitle: "THE EXPRESSION",
    image: day2Image,
    passes: [
      {
        passId: "junoon-no-stay",
        price: "₹299",
        type: "Full Day",
      },
      {
        passId: "junoon-stay",
        price: "₹469",
        type: "Full Day",
        extra: "with Stay",
      },
    ],
  },

  {
    id: 3,
    day: "Day-3",
    title: "JASHAN",
    subtitle: "THE CELEBRATION",
    image: day3Image,
    passes: [
      {
        passId: "jashan-no-stay",
        price: "₹499",
        type: "Full Day",
      },
      {
        passId: "jashan-stay",
        price: "₹679",
        type: "Full Day",
        extra: "with Stay",
      },
    ],
  },
];

/* =========================================================
   COMPOSITE PASSES

   Each pass contains a `memberConfigs` map.
   The selected member-range button decides which config is
   rendered on the card.

   You can change price / features / any other card field for
   a particular range without changing the JSX.
========================================================= */

const memberOptions = [
  { id: "1-2", label: "1-2", min: 1, max: 2 },
  { id: "3-4", label: "3-4", min: 3, max: 4 },
  { id: "5-7", label: "5-7", min: 5, max: 7 },
  { id: "8-10", label: "8+", min: 8, max: 10 },
];

const compositePasses = [
  {
    id: 1,
    passId: "composite-3d",
    titleLine1: "3-DAYS",
    titleLine2: "PASS",
    watermarkTop: "3D",
    watermarkBottom: "3N",

    // Common features for this card.
    // A member config can override this whole array if required.
    features: [
      { text: "Fast Entry", available: true },
      { text: "Accommodation", available: true },
      {
        text: "Free Entry to any no. of eligible events",
        available: true,
      },
      { text: "No Event Registration Charges", available: true },
      { text: "Access to all Indoor events", available: true },
      {
        text: "Free Entry to any no. of eligible events",
        available: true,
      },
      { text: "Bollywood Star Night 1(Concert)", available: true },
      { text: "Bollywood Star Night 2(Concert)", available: false },
    ],

    memberConfigs: {
      "1-2": { price: "₹1399" },
      "3-4": { price: "₹1349" },
      "5-7": { price: "₹1299" },
      "8-10": { price: "₹1249" },
    },
  },

  {
    id: 2,
    passId: "composite-4d",
    titleLine1: "4-DAYS",
    titleLine2: "PASS",
    watermarkTop: "4D",
    watermarkBottom: "4N",

    features: [
      { text: "Fast Entry", available: true },
      { text: "Accommodation", available: true },
      {
        text: "Free Entry to any no. of eligible events",
        available: true,
      },
      { text: "No Event Registration Charges", available: true },
      { text: "Access to all Indoor events", available: true },
      {
        text: "Free Entry to any no. of eligible events",
        available: true,
      },
     { text: "Bollywood Star Night 1(Concert)", available: true },
     { text: "Bollywood Star Night 2(Concert)", available: true },
    ],

    memberConfigs: {
      "1-2": { price: "₹1999" },
      "3-4": { price: "₹1949" },
      "5-7": { price: "₹1899" },
      "8-10": { price: "₹1799" },
    },
  },
];

/*
  Returns the final card data for the currently selected member range.

  This is intentionally generic: later, a particular range can override
  price, features, title, watermark, etc. by adding those keys inside
  memberConfigs[range].
*/
const getCompositePassForMembers = (pass, memberRange) => {
  const memberConfig =
    pass.memberConfigs?.[memberRange] ??
    pass.memberConfigs?.["1-2"] ??
    {};

  return {
    ...pass,
    ...memberConfig,
    memberRange,
    features: memberConfig.features ?? pass.features,
  };
};

function Passes() {
  const [selectedMembers, setSelectedMembers] = useState("1-2");

  const { user } = useAuth();

  /*
   * The catalogue is fetched from the server rather than read off the
   * arrays above. Those arrays drive the CARD ARTWORK; the checkout needs
   * the authoritative price, the group-size bands and the stay details,
   * and they must come from the same file that charges. Fetched once on
   * mount so opening a dialog is instant.
   */
  const [catalogue, setCatalogue] = useState([]);
  const [catalogueError, setCatalogueError] = useState("");
  /* Starts true so the buttons read "LOADING..." on first paint instead of
     briefly looking ready while the fetch is still in flight. */
  const [isCatalogueLoading, setIsCatalogueLoading] = useState(true);

  const [checkoutPassId, setCheckoutPassId] = useState(null);
  const [checkoutBand, setCheckoutBand] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    getPassCatalogue()
      .then((res) => {
        if (isMounted) setCatalogue(res?.data?.passes || []);
      })
      .catch((error) => {
        // Non-fatal: the cards still render from the static arrays. Only
        // the GET PASS buttons need the catalogue, so the message is shown
        // beside them rather than replacing the page.
        if (isMounted) setCatalogueError(error.message);
      })
      .finally(() => {
        if (isMounted) setIsCatalogueLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  /* Whether booking can work at all.

     This gates the GET PASS buttons. Without it they stayed fully enabled when
     the catalogue fetch had failed, and clicking one set checkoutPassId to an id
     that `catalogue.find` could not resolve - so `checkoutPass` stayed null, the
     modal's isOpen stayed false, and the button did nothing at all with no
     explanation. The only hint was a paragraph at the very bottom of the
     composite section, far below the day cards most people click first. */
  const isCatalogueReady = !isCatalogueLoading && catalogue.length > 0;

  const checkoutPass =
    catalogue.find((entry) => entry.passId === checkoutPassId) || null;

  /**
   * Opens checkout, or the sign-in dialog if nobody is signed in.
   *
   * Buying requires an account because the buyer's contact details are
   * snapshotted onto the purchase from their profile, never from the form.
   */
  const openCheckout = (passId, band) => {
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    /* Belt and braces alongside the disabled buttons: if the catalogue is not
       loaded there is no price to check out with, so say so instead of setting an
       id that resolves to nothing and silently opening no modal. */
    if (!catalogue.some((entry) => entry.passId === passId)) {
      setCatalogueError(
        catalogueError ||
          "Pass details could not be loaded. Please refresh and try again."
      );
      return;
    }

    setCheckoutPassId(passId);
    setCheckoutBand(band);
  };

  const closeCheckout = () => {
    setCheckoutPassId(null);
    setCheckoutBand(null);
  };

  /* =========================================================
     DAY-WISE GET PASS

     No band: day passes are a flat per-person rate, so any group size up
     to the cap is priced identically.
  ========================================================= */

  const handleGetPass = (pass) => {
    openCheckout(pass.passId, null);
  };

  /* =========================================================
     COMPOSITE GET PASS

     The band picked on the card is carried through, so checkout offers
     only the head counts inside it and the advertised per-person price is
     the one charged.
  ========================================================= */

  const handleCompositePass = (pass) => {
    openCheckout(pass.passId, selectedMembers);
  };

  return (
    <>
      <Navbar />

      <div className="passes-page">
        {/* =====================================================
            PAGE BACKGROUND TINT
        ====================================================== */}

        <div className="passes-page-overlay" />

        <main className="passes-container">
          {/* =================================================
              DAY-WISE PASSES HEADING
          ================================================== */}

          <div className="passes-heading-wrapper">
            <div className="passes-heading-line" />

            <h1 className="passes-heading">
              DAY-WISE PASSES
            </h1>

            <div className="passes-heading-line" />
          </div>

          <div
            role="note"
            aria-label="Day 4 pass availability"
            style={{
              maxWidth: "760px",
              margin: "4px auto 28px",
              padding: "14px 20px",
              border: "1px solid rgba(255,255,255,0.55)",
              borderRadius: "14px",
              background:
                "linear-gradient(135deg, rgba(76, 8, 8, 0.92), rgba(35, 3, 3, 0.82))",
              boxShadow: "0 8px 28px rgba(0,0,0,0.22)",
              textAlign: "center",
              color: "#fff",
              backdropFilter: "blur(8px)",
            }}
          >
            <strong
              style={{
                display: "block",
                marginBottom: "4px",
                letterSpacing: "0.08em",
              }}
            >
              DAY 4 PASS NOTICE
            </strong>
            <span style={{ opacity: 0.92 }}>
              Individual Day 4 pass is not available. Please choose the 4-Day
              Composite Pass for Day 4 access.
            </span>
          </div>

          {/* Sits ABOVE the cards, not at the foot of the composite section
              where it used to live. The day cards are the first thing on the
              page and the first thing anyone clicks, so an explanation for why
              their buttons are dead has to be visible without scrolling past
              every pass on the page. role="alert" so it is announced when it
              appears rather than only being visible. */}
          {catalogueError && (
            <p className="passes-load-error" role="alert">
              Pass prices could not be loaded, so booking is unavailable
              right now. Please refresh, or contact the organisers if it
              keeps happening.
            </p>
          )}

          {/* =================================================
              DAY-WISE PASS CARDS
          ================================================== */}

          <div className="passes-grid">
            {passes.map((day) => (
              <article
                key={day.id}
                className="pass-card"
                style={{
                  backgroundImage: `url(${day.image})`,
                }}
              >
                <div className="pass-card-overlay" />

                <div className="pass-card-content">
                  {/* Day */}

                  <div className="pass-day-badge">
                    {day.day}
                  </div>

                  {/* Title */}

                  <div className="pass-title-section">
                    <h2>{day.title}</h2>

                    <div className="pass-title-divider">
                      <span />

                      <p>{day.subtitle}</p>

                      <span />
                    </div>
                  </div>

                  {/* Pass Options */}

                  <div className="pass-options">
                    {day.passes.map((pass, index) => (
                      <div
                        className="pass-option"
                        key={index}
                      >
                        <div className="pass-price-section">
                          <span className="pass-price">
                            {pass.price}
                          </span>

                          <div className="pass-type">
                            <span>{pass.type}</span>

                            {pass.extra && (
                              <span>
                                {pass.extra}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="get-pass-btn"
                          onClick={() => handleGetPass(pass)}
                          disabled={!isCatalogueReady}
                          aria-disabled={!isCatalogueReady}
                        >
                          <span>
                            {isCatalogueLoading
                              ? "LOADING..."
                              : isCatalogueReady
                                ? "GET PASS"
                                : "UNAVAILABLE"}
                          </span>

                          <span className="pass-arrow">
                            →
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* =====================================================
              COMPOSITE PASSES SECTION
          ====================================================== */}

          <section className="composite-section">
            {/* ===============================================
                COMPOSITE HEADING
            ================================================ */}

            <div className="composite-heading-wrapper">
              <div className="composite-heading-line" />

              <h2 className="composite-heading">
                COMPOSITE PASSES
              </h2>

              <div className="composite-heading-line" />
            </div>

            {/* ===============================================
                MEMBER SELECTION
            ================================================ */}

            <div className="composite-member-selector">
              <p>
                Select Number of Members
              </p>

              <div className="member-buttons">
                {memberOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`member-btn ${
                      selectedMembers === option.id
                        ? "member-btn-active"
                        : ""
                    }`}
                    onClick={() =>
                      setSelectedMembers(option.id)
                    }
                    aria-pressed={
                      selectedMembers === option.id
                    }
                    aria-label={`${option.label} members`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ===============================================
                COMPOSITE PASS CARDS
            ================================================ */}

            <div className="composite-grid">
              {compositePasses.map((pass) => {
                const currentPass = getCompositePassForMembers(
                  pass,
                  selectedMembers
                );

                return (
                <article
                  key={pass.id}
                  className="composite-card"
                  data-member-range={selectedMembers}
                >
                  {/* Decorative large text */}

                  <div
                    className="composite-watermark"
                    aria-hidden="true"
                  >
                    <span>
                      {currentPass.watermarkTop}
                    </span>

                    <span>
                      {currentPass.watermarkBottom}
                    </span>
                  </div>

                  {/* Card Content */}

                  <div className="composite-card-content">
                    {/* Title */}

                    <h3 className="composite-card-title">
                      <span>
                        {currentPass.titleLine1}
                      </span>

                      <span>
                        {currentPass.titleLine2}
                      </span>
                    </h3>

                    {/* Price */}

                    <div className="composite-price-row">
                      <span className="composite-currency">
                        ₹
                      </span>

                      <span
                        key={`${pass.id}-${selectedMembers}-${currentPass.price}`}
                        className="composite-price composite-price-change"
                      >
                        {currentPass.price.replace(
                          "₹",
                          ""
                        )}
                      </span>

                      <span className="composite-person">
                        / Person
                      </span>
                    </div>

                    {/* Get Pass Button */}

                    <button
                      type="button"
                      className="composite-get-pass"
                      onClick={() =>
                        handleCompositePass(pass)
                      }
                      disabled={!isCatalogueReady}
                      aria-disabled={!isCatalogueReady}
                    >
                      <span>
                        {isCatalogueLoading
                          ? "LOADING..."
                          : isCatalogueReady
                            ? "GET PASS"
                            : "UNAVAILABLE"}
                      </span>

                      <span className="composite-arrow">
                        →
                      </span>
                    </button>

                    {/* Features */}

                    <ul className="composite-features">
                      {currentPass.features.map(
                        (feature, index) => (
                          <li
                            key={`${pass.id}-${index}`}
                          >
                            <span
                              className={`feature-icon ${
                                feature.available
                                  ? "feature-available"
                                  : "feature-unavailable"
                              }`}
                            >
                              {feature.available
                                ? "✓"
                                : "×"}
                            </span>

                            <span className="feature-text">
                              {feature.text}
                            </span>
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                </article>
                );
              })}
            </div>
          </section>
        </main>
      </div>

      <PassCheckoutModal
        isOpen={Boolean(checkoutPass)}
        onClose={closeCheckout}
        pass={checkoutPass}
        initialBand={checkoutBand}
        buyerName={user?.name}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode="login"
      />

      <Footer showCountdown={false} />
    </>
  );
}

export default Passes;