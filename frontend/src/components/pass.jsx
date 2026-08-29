import React, { useState } from "react";
import Navbar from "../components/Navbar";

import day1Image from "../assets/pass/day1.png";
import day2Image from "../assets/pass/day2.png";
import day3Image from "../assets/pass/day3.png";
import Footer from "../components/Footer";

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
        price: "₹299",
        type: "Full Day",
      },
      {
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
        price: "₹299",
        type: "Full Day",
      },
      {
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
        price: "₹499",
        type: "Full Day",
      },
      {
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
  { id: "8-10", label: "8-10", min: 8, max: 10 },
];

const compositePasses = [
  {
    id: 1,
    titleLine1: "1-DAY",
    titleLine2: "PASS",
    watermarkTop: "1D",
    watermarkBottom: "1N",

    // Common features for this card.
    // A member config can override this whole array if required.
    features: [
      { text: "Fast Entry", available: true },
      { text: "Accommodation", available: true },
      {
        text: "Free Entry to any no. of eligible events",
        available: false,
      },
      { text: "No Event Registration Charges", available: false },
      { text: "Access to all Indoor events", available: false },
      {
        text: "Free Entry to any no. of eligible events",
        available: false,
      },
      { text: "Bollywood Star Night(Concert)", available: false },
    ],

    memberConfigs: {
      "1-2": { price: "₹469" },
      "3-4": { price: "₹449" },
      "5-7": { price: "₹429" },
      "8-10": { price: "₹399" },
    },
  },

  {
    id: 2,
    titleLine1: "3-DAYS",
    titleLine2: "PASS",
    watermarkTop: "3D",
    watermarkBottom: "3N",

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
      { text: "Bollywood Star Night(Concert)", available: false },
    ],

    memberConfigs: {
      "1-2": { price: "₹1399" },
      "3-4": { price: "₹1349" },
      "5-7": { price: "₹1299" },
      "8-10": { price: "₹1249" },
    },
  },

  {
    id: 3,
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
      { text: "Bollywood Star Night(Concert)", available: true },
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

  /* =========================================================
     DAY-WISE GET PASS
  ========================================================= */

  const handleGetPass = (day, pass) => {
    console.log("Selected Day:", day);
    console.log("Selected Pass:", pass);

    // Later:
    // navigate("/register");
  };

  /* =========================================================
     COMPOSITE GET PASS
  ========================================================= */

  const handleCompositePass = (pass) => {
    const selectedPass = getCompositePassForMembers(
      pass,
      selectedMembers
    );

    console.log("Selected Composite Pass:", selectedPass);
    console.log("Number of Members:", selectedMembers);
    console.log("Selected Price:", selectedPass.price);

    // Later you can navigate to your registration/payment page.
    // The resolved pass already contains the correct range-specific data.
    //
    // Example:
    // navigate("/register", {
    //   state: {
    //     pass: selectedPass,
    //     members: selectedMembers,
    //     price: selectedPass.price,
    //   },
    // });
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
                          onClick={() =>
                            handleGetPass(day, pass)
                          }
                        >
                          <span>GET PASS</span>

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
                    >
                      <span>GET PASS</span>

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
      <Footer />
    </>
  );
}

export default Passes;