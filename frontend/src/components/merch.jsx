import React, { useEffect, useRef, useState } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { FaArrowLeft } from "react-icons/fa6";
import { FaArrowRight } from "react-icons/fa6";
import img1 from "../assets/merch/img1.png";
import img2 from "../assets/merch/image.png";
import shirt from "../assets/merch/shirt.png";
import shirt2 from "../assets/merch/shirt2.png";
import starNightImage from "../assets/events/event1.png";
import mridang from "../assets/events/Group 3.png";

import "./merch.css";

/*
  All products now belong to ONE circular/elliptical turntable.

  Index 0 starts in the featured top-centre position.
  Clicking another item rotates the complete system until
  that item occupies the featured position.
*/
/*
  ALL modal data lives here.

  IMPORTANT:
  The UI below does NOT hard-code price/specification values anymore.
  Size buttons are created from the `sizes` dictionary and the currently
  selected size controls every value rendered in the modal.
*/
const OFFICIAL_MERCH_DETAILS = {
  title: "OFFICIAL MERCHANDISE",
  description:
    "Lorem ipsum dolor sit amet, consectetur temporadipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. incididunt ut labore et dolore magna aliqua.",

  defaultSize: "M",

  gallery: [img1, img2, shirt, shirt2],

  preorder: {
    title: "Pre-Order for Fest Pickup Only",
    description:
      "This is a pre-order for attendees visiting the fest. Please purchase only if you plan to attend the fest and collect your order in person. Orders will not be shipped or delivered.",
  },

  /*
    Dictionary keyed by the value shown on the UI button.

    Change ANY value here later and the modal updates automatically.
    No JSX change is needed.
  */
  sizes: {
    S: {
      name: "Small",
      price: 359,
      specs: [
        { label: "Cloth Type", value: "Cotton" },
        { label: "Cloth Quality", value: "240 GSM" },
        { label: "Sleeve", value: "Half Sleeve" },
        { label: "Collar", value: "Non Collared" },
      ],
    },

    M: {
      name: "Medium",
      price: 369,
      specs: [
        { label: "Cloth Type", value: "Cotton" },
        { label: "Cloth Quality", value: "240 GSM" },
        { label: "Sleeve", value: "Half Sleeve" },
        { label: "Collar", value: "Non Collared" },
      ],
    },

    L: {
      name: "Large",
      price: 379,
      specs: [
        { label: "Cloth Type", value: "Cotton" },
        { label: "Cloth Quality", value: "240 GSM" },
        { label: "Sleeve", value: "Half Sleeve" },
        { label: "Collar", value: "Non Collared" },
      ],
    },

    XL: {
      name: "Extra Large",
      price: 389,
      specs: [
        { label: "Cloth Type", value: "Cotton" },
        { label: "Cloth Quality", value: "240 GSM" },
        { label: "Sleeve", value: "Half Sleeve" },
        { label: "Collar", value: "Non Collared" },
      ],
    },

    XXL: {
      name: "Double XL",
      price: 399,
      specs: [
        { label: "Cloth Type", value: "Cotton" },
        { label: "Cloth Quality", value: "240 GSM" },
        { label: "Sleeve", value: "Half Sleeve" },
        { label: "Collar", value: "Non Collared" },
      ],
    },
  },
};

const merchItems = [
  {
    id: "main-shirt",
    image: img1,
    label: "Mridang Official Shirt",
    depth: 5,
    delay: "0s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "right-mid",
    image: img2,
    label: "Mridang Merch Right",
    depth: 10,
    delay: "-1.4s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "right-bottom",
    image: shirt,
    label: "Mridang Merch Bottom Right",
    depth: 13,
    delay: "-2.1s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "left-bottom",
    image: shirt2,
    label: "Mridang Merch Bottom Left",
    depth: 13,
    delay: "-0.9s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "left-mid",
    image: shirt,
    label: "Mridang Merch Left",
    depth: 10,
    delay: "-1.8s",
    details: OFFICIAL_MERCH_DETAILS,
  },
];

const ITEM_COUNT = merchItems.length;
const ANGLE_STEP = 360 / ITEM_COUNT;

/*
  -90deg = top of the orbit.
  This is our featured / hero position.
*/
const FOCUS_ANGLE = -90;
const ROTATION_DURATION = 950;
const CENTER_EXPAND_DURATION = 420;

function shortestAngleDelta(fromAngle, toAngle) {
  let delta = ((toAngle - fromAngle + 540) % 360) - 180;

  // Prevent a possible -180 edge case from always choosing one side.
  if (delta === -180) delta = 180;

  return delta;
}

function ringSlotForItem(itemIndex, activeIndex) {
  return (itemIndex - activeIndex + ITEM_COUNT) % ITEM_COUNT;
}

// Rotation is tied to the VISUAL SLOT, not the product.
// This keeps the left/right composition mirrored like the Figma design
// even after another shirt is rotated into the featured position.
function rotationForSlot(slot) {
  if (slot === 1) return 12;
  if (slot === 2) return -9;
  if (slot === 3) return 9;
  if (slot === 4) return -12;
  return 0;
}

export default function Merch() {
  const heroRef = useRef(null);
  const rotationRef = useRef(0);
  const rotationTimerRef = useRef(null);
  const expansionTimerRef = useRef(null);

  const [rotation, setRotation] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isRotating, setIsRotating] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);

  // Shop modal always opens for the product currently sitting in the
  // featured / centre slot of the carousel.
  const [isShopModalOpen, setIsShopModalOpen] = useState(false);
  const [selectedPreview, setSelectedPreview] = useState(merchItems[0].image);
  const [selectedSize, setSelectedSize] = useState(
    merchItems[0].details.defaultSize
  );

  /*
    These are the ONLY objects the modal reads from.
    When selectedSize changes, selectedSizeInfo changes automatically,
    which re-renders price and specifications.
  */
  const activeMerch = merchItems[activeIndex];
  const activeDetails = activeMerch.details;
  const selectedSizeInfo =
    activeDetails.sizes[selectedSize] ??
    activeDetails.sizes[activeDetails.defaultSize];

  useEffect(() => {
    return () => {
if (rotationTimerRef.current) {
        clearTimeout(rotationTimerRef.current);
      }

      if (expansionTimerRef.current) {
        clearTimeout(expansionTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isShopModalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsShopModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isShopModalOpen]);

  /*
    ARROW-ONLY TURNTABLE NAVIGATION

    Merchandise itself is no longer clickable.

    NEXT:
      activeIndex moves forward by one
      the complete orbit rotates by -ANGLE_STEP

    PREVIOUS:
      activeIndex moves backward by one
      the complete orbit rotates by +ANGLE_STEP

    Keeping rotation cumulative prevents a jump when the carousel wraps
    from the last item back to the first item.
  */
  const rotateMerchByStep = (direction) => {
    // Do not start another turn while the current item is travelling
    // or while the newly centred item is doing its expansion.
    if (isRotating || isExpanding) return;

    const isNext = direction === "next";

    const nextIndex = isNext
      ? (activeIndex + 1) % ITEM_COUNT
      : (activeIndex - 1 + ITEM_COUNT) % ITEM_COUNT;

    const rotationDelta = isNext ? -ANGLE_STEP : ANGLE_STEP;
    const nextRotation = rotationRef.current + rotationDelta;

    rotationRef.current = nextRotation;

    /*
      activeIndex changes immediately so the target receives the centre
      position. CSS intentionally keeps that target at SIDE-MERCH size
      while .is-rotating is present.

      Sequence:
        1) target travels to centre at small size
        2) ROTATION_DURATION finishes
        3) .is-rotating is removed
        4) target expands at the centre
    */
    setIsRotating(true);
    setIsExpanding(false);
    setActiveIndex(nextIndex);
    setRotation(nextRotation);

    if (rotationTimerRef.current) {
      clearTimeout(rotationTimerRef.current);
    }

    if (expansionTimerRef.current) {
      clearTimeout(expansionTimerRef.current);
    }

    rotationTimerRef.current = setTimeout(() => {
      setIsRotating(false);
      setIsExpanding(true);

      expansionTimerRef.current = setTimeout(() => {
        setIsExpanding(false);
      }, CENTER_EXPAND_DURATION);
    }, ROTATION_DURATION);
  };

  const handlePreviousMerch = () => {
    rotateMerchByStep("previous");
  };

  const handleNextMerch = () => {
    rotateMerchByStep("next");
  };

  const handleSizeSelect = (size, event) => {
    setSelectedSize(size);

    // Remove the browser's persistent blue focus ring after a mouse click.
    // Keyboard users still get :focus-visible styling from CSS.
    if (event?.detail > 0) {
      event.currentTarget.blur();
    }
  };

  const handleShopNow = () => {
    const activeProduct = heroRef.current?.querySelector(
      ".mr-merch-orbit-item.is-active img"
    );

    // Keep the tiny acknowledgement on the featured shirt, then open
    // the same product inside the bottom-sliding detail panel.
    if (activeProduct) {
      activeProduct.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.035)" },
          { transform: "scale(1)" },
        ],
        {
          duration: 320,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }
      );
    }

    setSelectedPreview(activeMerch.image);
    setSelectedSize(activeDetails.defaultSize);
    setIsShopModalOpen(true);
  };

  const closeShopModal = () => {
    setIsShopModalOpen(false);
  };


  return (
    <>
      {/* Navbar sits OUTSIDE <main> here, matching Events and Schedule.
          It used to be nested in .mr-merch-hero, which sets
          `isolation: isolate` - that forces a new stacking context, so the
          AuthModal rendered inside Navbar had its z-[10000] measured only
          against the hero's own children instead of the page. The footer
          (z-20, a sibling of <main>) therefore painted over it, and the
          hero's `overflow: hidden` clipped it too. That is why login,
          signup, forgot-password, OTP and password-change were hidden
          behind the footer on this page only.

          Nothing is lost by moving it: Navbar is `position: fixed` with
          its own top/z-index, so it positions against the viewport
          regardless of where it sits in the tree. */}
      <Navbar />

      <main className="mr-merch-page">
        <section
          ref={heroRef}
          className="mr-merch-hero"
          style={{
            backgroundImage: `
              linear-gradient(
                180deg,
                rgba(66, 0, 2, 0.91) 0%,
                rgba(51, 0, 2, 0.93) 42%,
                rgba(31, 0, 1, 0.95) 70%,
                rgba(12, 0, 0, 0.985) 100%
              ),
              url(${starNightImage})
            `,
          }}
        >
          <div className="mr-merch-vignette" aria-hidden="true" />
          <div className="mr-merch-bottom-shade" aria-hidden="true" />

          {/* =====================================================
              ROTATING MERCH TURNTABLE
          ====================================================== */}
          <div
            className={`mr-merch-stage ${
              isRotating ? "is-rotating" : ""
            } ${isExpanding ? "is-expanding" : ""}`}
          >
            {/* Fixed Figma-style light + floor shadow.
                These stay at the featured centre slot while merch rotates. */}
            <div className="mr-merch-focus-light" aria-hidden="true">
              <div className="mr-merch-focus-core" />
              <div className="mr-merch-focus-rays" />
            </div>

            <div className="mr-merch-focus-shadow" aria-hidden="true" />

            {merchItems.map((item, index) => {
              const ringSlot = ringSlotForItem(index, activeIndex);

              /*
                IMPORTANT:
                Keep the angle continuous instead of normalising it to
                0-360. That prevents the browser from suddenly jumping
                backwards when crossing 0deg.
              */
              const orbitAngle =
                FOCUS_ANGLE +
                index * ANGLE_STEP +
                rotation;

              const isActive = index === activeIndex;

              return (
                <div
                  key={item.id}
                  className={`mr-merch-orbit-item ${
                    isActive ? "is-active" : ""
                  }`}
                  data-merch-depth={item.depth}
                  data-ring-slot={ringSlot}
                  aria-hidden={!isActive}
                  style={{
                    "--mr-orbit-angle": `${orbitAngle}deg`,
                    "--mr-base-rotate": `${rotationForSlot(ringSlot)}deg`,
                  }}
                >
                  <div
                    className="mr-merch-floating-layer"
                    style={{
                      "--mr-float-delay": item.delay,
                    }}
                  >
                    <img
                      src={item.image}
                      alt={item.label}
                      draggable="false"
                    />
                  </div>
                </div>
              );
            })}

            {/* Arrow-only navigation: merch images themselves are not clickable. */}
            <button
              type="button"
              className="mr-merch-carousel-arrow mr-merch-carousel-arrow--prev"
              onClick={handlePreviousMerch}
              disabled={isRotating || isExpanding}
              aria-label="Show previous merchandise"
            >
              <FaArrowLeft />
            </button>

            <button
              type="button"
              className="mr-merch-carousel-arrow mr-merch-carousel-arrow--next"
              onClick={handleNextMerch}
              disabled={isRotating || isExpanding}
              aria-label="Show next merchandise"
            >
              <FaArrowRight />
            </button>
          </div>

          {/* =====================================================
              CENTRE COPY
          ====================================================== */}
          <div className="mr-merch-copy">
            <div className="mr-merch-wordmark" aria-label="Mridang Merch">
              <img src={mridang} alt="Mridang" />
              <span>MERCH</span>
            </div>

            <p>
              Lorem ipsum dolor sit amet, consectetur
              <br className="mr-merch-desktop-break" />
              adipiscing elit. Sed do eiusmod tempor incididunt
              <br className="mr-merch-desktop-break" />
              ut labore et dolore magna aliqua.
            </p>

            <button
              className="mr-merch-shop"
              type="button"
              onClick={handleShopNow}
            >
              <span>Shop Now</span>
            </button>
          </div>
        </section>

        {/* =====================================================
            SHOP DETAILS — slides up from the bottom like the
            Events card modal and is mapped to the centre merch.
        ====================================================== */}
        <div
          className={`mr-shop-modal-overlay ${
            isShopModalOpen ? "show" : ""
          }`}
          onClick={closeShopModal}
          aria-hidden={!isShopModalOpen}
        >
          <section
            className="mr-shop-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeMerch.label} details`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="mr-shop-modal-back"
              onClick={closeShopModal}
              aria-label="Close merchandise details"
            >
              ←
            </button>

            <div className="mr-shop-modal-grid">
              <div className="mr-shop-modal-left">
                <div className="mr-shop-product-frame">
                  <div className="mr-shop-product-glow" aria-hidden="true" />
                  <img
                    src={selectedPreview}
                    alt={activeMerch.label}
                    className="mr-shop-product-main"
                  />
                </div>

                <div className="mr-shop-thumbnails" aria-label="Product views">
                  {activeDetails.gallery.map((image, index) => (
                    <button
                      type="button"
                      key={`${image}-${index}`}
                      className={`mr-shop-thumb ${
                        selectedPreview === image ? "is-selected" : ""
                      }`}
                      onClick={() => setSelectedPreview(image)}
                      aria-label={`Show merchandise view ${index + 1}`}
                    >
                      <img src={image} alt="" />
                    </button>
                  ))}
                </div>

                <div className="mr-shop-preorder">
                  <strong>
                    ⊖ &nbsp; {activeDetails.preorder.title}
                  </strong>
                  <p>{activeDetails.preorder.description}</p>
                </div>
              </div>

              <div className="mr-shop-modal-right">
                <h2>{activeDetails.title}</h2>

                <p className="mr-shop-description">
                  {activeDetails.description}
                </p>

                <div className="mr-shop-price">
                  <span className="mr-shop-rupee">₹</span>
                  <span>{selectedSizeInfo.price}</span>
                  <small>/-</small>
                </div>

                <div className="mr-shop-size-label">Size</div>

                <div className="mr-shop-sizes">
                  {Object.entries(activeDetails.sizes).map(
                    ([sizeCode, sizeInfo]) => (
                      <button
                        type="button"
                        key={sizeCode}
                        className={
                          selectedSize === sizeCode ? "is-selected" : ""
                        }
                        aria-pressed={selectedSize === sizeCode}
                        aria-label={`Select ${sizeInfo.name} size`}
                        title={sizeInfo.name}
                        onClick={(event) =>
                          handleSizeSelect(sizeCode, event)
                        }
                      >
                        {sizeCode}
                      </button>
                    )
                  )}
                </div>

                <div className="mr-shop-specs">
                  {selectedSizeInfo.specs.map((spec) => (
                    <div key={spec.label}>
                      <span>{spec.label}</span>
                      <b>:</b>
                      <strong>{spec.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <button type="button" className="mr-shop-modal-cta">
              SHOP NOW
            </button>
          </section>
        </div>
      </main>

      {/* No countdown in the mobile footer — it belongs on the landing page. */}
      <Footer showCountdown={false} />
    </>
  );
}
