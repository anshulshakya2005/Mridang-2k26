import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import "./sponsors.css";

import purelyYouSun from "../assets/sponsors/purely-you-sun.jpg";
import purelyYouModel from "../assets/sponsors/purely-you-model.png";
import purelyYouLogo from "../assets/sponsors/purely-you-logo.png";
import sansuiMark from "../assets/sponsors/sansui-mark.png";
import amazonLogo from "../assets/sponsors/amazon-logo.png";

const sponsors = [
  {
    id: 1,
    name: "SANSUI",
    description:
      "Ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis.",
  },
  {
    id: 2,
    name: "SANSUI",
    description:
      "Ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis.",
  },
  {
    id: 3,
    name: "SANSUI",
    description:
      "Ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis.",
  },
];

const pastSponsors = [
  { id: "amazon", brand: "amazon" },
  { id: "google", brand: "google" },
  { id: "microsoft", brand: "microsoft" },
  { id: "atlassian", brand: "atlassian" },
  { id: "uber", brand: "uber" },
  { id: "zomato", brand: "zomato" },
];

const marqueeSponsors = [
  ...pastSponsors,
  ...pastSponsors,
];

function PastSponsorLogo({ brand }) {
  if (brand === "google") {
    return (
      <div
        className="summit-brand-logo summit-google"
        aria-label="Google"
      >
        <span>G</span>
        <span>o</span>
        <span>o</span>
        <span>g</span>
        <span>l</span>
        <span>e</span>
      </div>
    );
  }

  if (brand === "microsoft") {
    return (
      <div
        className="summit-brand-logo summit-microsoft"
        aria-label="Microsoft"
      >
        <span
          className="summit-microsoft-mark"
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
          <i />
        </span>

        <strong>Microsoft</strong>
      </div>
    );
  }

  if (brand === "atlassian") {
    return (
      <div
        className="summit-brand-logo summit-atlassian"
        aria-label="Atlassian"
      >
        

        <strong>ATLASSIAN</strong>
      </div>
    );
  }

  if (brand === "uber") {
    return (
      <div
        className="summit-brand-logo summit-uber"
        aria-label="Uber"
      >
        Uber
      </div>
    );
  }

  if (brand === "zomato") {
    return (
      <div
        className="summit-brand-logo summit-zomato"
        aria-label="Zomato"
      >
        zomato
      </div>
    );
  }

  if (brand === "amazon") {
    return (
      <img
        src={amazonLogo}
        alt="Amazon"
        className="summit-brand-image summit-amazon-logo"
      />
    );
  }

  return null;
}

function Sponsors() {
  return (
    <>
      <Navbar />

      <main className="summit-sponsors-page">
        <div className="summit-sponsors-shell">

          {/* =========================================
              MAIN SPONSOR BANNER

              Normal:
              same Purely You banner visible.

              Hover:
              same banner remains,
              background softens/blurs,
              sponsor details appear.
          ========================================== */}

<section className="summit-banner-section">

  <div
    className="summit-banner-frame"
    tabIndex={0}
  >

    {/* =================================
        NORMAL BANNER
        Always remains underneath
    ================================== */}
    <img
      src={purelyYouSun}
      alt="Be Purely You sunscreen sponsor"
      className="summit-banner-image"
    />


    {/* =================================
        FIGMA INFORMATION STATE

        Hidden normally.
        Appears on hover.
    ================================== */}
    <div className="summit-banner-hover-overlay">

      <div className="summit-figma-banner">

        {/* LEFT IMAGE */}
        <div className="summit-figma-model-wrap">

          <img
            src={purelyYouModel}
            alt="Model holding Purely You sunscreen"
            className="summit-figma-model"
          />

        </div>


        {/* RIGHT CONTENT */}
        <div className="summit-figma-content">

          {/* actual logo image */}
          <a
            href="https://www.bepurelyyou.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="summit-figma-logo-link"
          >
            <img
              src={purelyYouLogo}
              alt="Be Purely You"
              className="summit-figma-logo"
            />
          </a>


          <p className="summit-figma-description">
            Ut labore et dolore magna aliqua. Ut enim ad minim
            veniam, quis nostrud exercitation ullamco laboris
            nisi ut aliquip ex ea commodo consequat. Ut enim ad
            minim veniam, quis nostrud exercitation laboris ut
            aliqui. Ut labore et dolore magna aliqua. Ut enim ad
            minim veniam, quis nostrud exercitation ullamco
            laboris nisi ut aliquip ex ea commodo consequat.
            Ut enim ad minim veniam, quis nostrud exercitation
            laboris ut aliqui.
          </p>

        </div>

      </div>

    </div>

  </div>

</section>

          {/* =========================================
              THREE SANSUI SPONSOR CARDS
          ========================================== */}

          <section className="summit-cards-section">

            <div className="summit-card-grid">

              {sponsors.map((sponsor) => (
                <article
                  className="summit-sponsor-card"
                  key={sponsor.id}
                  tabIndex={0}
                >

                  <img
                    src={sansuiMark}
                    alt=""
                    aria-hidden="true"
                    className="summit-sansui-mark"
                  />

                  <h2 className="summit-sansui-name">
                    {sponsor.name}
                  </h2>

                  <p className="summit-card-description">
                    {sponsor.description}
                  </p>

                </article>
              ))}

            </div>

          </section>


          {/* =========================================
              PAST SPONSORS
          ========================================== */}

          <section className="summit-past-section">

            <h2 className="summit-past-title">
              PAST SPONSORS
            </h2>

            <div
              className="summit-marquee"
              aria-label="Past sponsors"
            >

              <div className="summit-marquee-track">

                {marqueeSponsors.map(
                  (item, index) => (
                    <div
                      className="summit-past-item"
                      key={`${item.id}-${index}`}
                      aria-hidden={
                        index >=
                        pastSponsors.length
                      }
                    >

                      <PastSponsorLogo
                        brand={item.brand}
                      />

                    </div>
                  )
                )}

              </div>

            </div>

          </section>

        </div>
      </main>

      <Footer showCountdown={false} />
    </>
  );
}

export default Sponsors;