import { useEffect, useRef, useState } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useScrollLock } from "../hooks/useScrollLock";
import img1 from "../assets/merch/img1.png";
import img2 from "../assets/merch/image.png";
import shirt from "../assets/merch/shirt.png";
import shirt2 from "../assets/merch/shirt2.png";
import paymentQr from "../assets/payment-qr.png";
import AuthModal from "./AuthModal";
import { useAuth } from "../context/AuthContext";
import {
  getMerchCatalogue,
  createProofUploadSignature,
  uploadPaymentProof,
  placeMerchOrder,
} from "../lib/authApi";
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
    "Wear the rhythm. Carry the legacy. A little heritage, a little attitude, and a whole lot of Mridang. Made to live beyond the fest.",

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
    // Placeholder names until the real ones are decided. These must
    // match the labels in backend/src/config/merchCatalogue.js, which
    // is what gets stored on the order and shown to the organisers.
    label: "Item 1",
    depth: 5,
    delay: "0s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "right-mid",
    image: img2,
    label: "Item 2",
    depth: 10,
    delay: "-1.4s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "right-bottom",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788286190/merch1.png",
    label: "Item 3",
    depth: 13,
    delay: "-2.1s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "left-bottom",
    image: shirt2,
    label: "Item 4",
    depth: 13,
    delay: "-0.9s",
    details: OFFICIAL_MERCH_DETAILS,
  },
  {
    id: "left-mid",
    image: shirt,
    label: "Item 5",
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

  /* ── Prices come from the server ────────────────────────────
     OFFICIAL_MERCH_DETAILS.sizes above supplies the SPECIFICATIONS (cloth type,
     GSM, sleeve, collar) and the size names, which are presentation only. It also
     carries `price` values, and those used to be what the UI displayed - a second
     copy of the price list, duplicating backend/src/config/merchCatalogue.js.

     That copy is what made this worth fixing: the server resolves the amount from
     its own catalogue and ignores anything the client sends, so the two never
     disagree about what gets CHARGED. They can absolutely disagree about what the
     buyer was SHOWN. Edit the price in merchCatalogue.js and this page would go on
     advertising the old figure, printing it on the "Scan & pay ₹X" line next to the
     UPI QR - so someone would pay one amount while the order recorded another, and
     reconciling that at the pickup desk is somebody's afternoon.

     So the catalogue is fetched on mount and the server price wins. The local
     `price` fields are kept only as the fallback below, for when the fetch fails. */
  const [serverCatalogue, setServerCatalogue] = useState([]);
  const [catalogueError, setCatalogueError] = useState("");

  useEffect(() => {
    let isMounted = true;

    getMerchCatalogue()
      .then((res) => {
        if (isMounted) setServerCatalogue(res?.data?.items || []);
      })
      .catch((error) => {
        /* Non-fatal. The carousel, the gallery and the specs do not need this,
           so the page still renders; only ordering is blocked, because placing an
           order against a price we are not sure of is the thing worth avoiding. */
        if (isMounted) setCatalogueError(error.message);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  /* The server's entry for the item currently in the featured slot. */
  const activeServerItem =
    serverCatalogue.find((item) => item.itemId === activeMerch.id) || null;

  const serverSizes = activeServerItem?.sizes || [];

  /* Resolved ONCE and used for both lookups below.

     selectedSize can name a size the active item does not stock, in which case
     the local table falls back to the item's default. Both lookups have to agree
     on which size that is - reading `selectedSize` for the price while the specs
     had silently fallen back to the default would show the two side by side in
     the same panel, describing different sizes. */
  const effectiveSize = activeDetails.sizes[selectedSize]
    ? selectedSize
    : activeDetails.defaultSize;

  const localSizeInfo = activeDetails.sizes[effectiveSize];

  /* Server price for the selected size, or null when the catalogue has not
     loaded. Kept as null rather than falling back silently to the local number,
     so `isPricingReady` below can tell "loaded" apart from "guessed". */
  const serverPrice =
    serverSizes.find((entry) => entry.size === effectiveSize)?.price ?? null;

  /* Specs and the size name stay local (the server catalogue does not carry
     them); the price is overridden by the server whenever it is available. */
  const selectedSizeInfo = {
    ...localSizeInfo,
    price: serverPrice ?? localSizeInfo.price,
  };

  /* Ordering is gated on this. A checkout that shows a price the server did not
     supply is exactly the mismatch this whole block exists to prevent. */
  const isPricingReady = serverPrice !== null;

  /* =========================================================
     PAYMENT STAGE
     =========================================================
     Second modal, opened from the SHOP NOW button inside the shop
     details panel. Merch is paid at order time because the order has
     to be placed with the vendor by phone, so the buyer scans the QR,
     enters the UPI reference and attaches a screenshot before the
     order is accepted. */
  const { user } = useAuth();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [proofFile, setProofFile] = useState(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  // Displayed only. The server recomputes this from its own catalogue,
  // so a tampered value here changes nothing that gets charged.
  const orderTotal = selectedSizeInfo.price * quantity;

  const MAX_QUANTITY = 5;
  const MAX_PROOF_MB = 10;
  const ACCEPTED_PROOF_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "application/pdf",
  ];

  const resetPaymentState = () => {
    setQuantity(1);
    setProofFile(null);
    setOrderError("");
    setPlacedOrder(null);
    setIsSubmittingOrder(false);
  };

  const decreaseQuantity = () => {
    setQuantity((current) => Math.max(1, current - 1));
  };

  const increaseQuantity = () => {
    setQuantity((current) => Math.min(MAX_QUANTITY, current + 1));
  };

  const closePaymentModal = () => {
    if (isSubmittingOrder) return;

    setIsPaymentModalOpen(false);
    resetPaymentState();
  };

  /* SHOP NOW inside the details panel. Ordering requires an account -
     the order is tied to a user so the organisers know who to hand the
     merch to - so an unauthenticated visitor gets the auth modal
     instead, matching how Events.jsx gates registration. */
  const handleProceedToPayment = () => {
    if (!user) {
      /* Payment sits at z-index 10001, above AuthModal's 10000, so it
         is explicitly closed here rather than relying on the two never
         overlapping - otherwise a stale payment dialog would cover the
         login form. */
      setIsPaymentModalOpen(false);
      setIsAuthModalOpen(true);
      return;
    }

    /* Refuse to open checkout on an unconfirmed price. The payment step shows a
       "Scan & pay ₹X" figure beside the QR, and the buyer transfers exactly that
       amount by hand - so showing a number the server did not supply risks them
       paying one amount while the order records another. */
    if (!isPricingReady) {
      setCatalogueError(
        catalogueError ||
          "Merch prices could not be loaded. Please refresh and try again."
      );
      return;
    }

    resetPaymentState();
    setIsPaymentModalOpen(true);
  };

  const handleProofFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    setOrderError("");

    if (!file) {
      setProofFile(null);
      return;
    }

    // Checked here purely to save the user a pointless upload; the
    // server re-checks against Cloudinary's own metadata afterwards.
    if (!ACCEPTED_PROOF_TYPES.includes(file.type)) {
      setProofFile(null);
      setOrderError(
        "Attach a JPG, PNG, WEBP, HEIC or PDF of your payment."
      );
      return;
    }

    if (file.size > MAX_PROOF_MB * 1024 * 1024) {
      setProofFile(null);
      setOrderError(`Screenshot must be under ${MAX_PROOF_MB}MB.`);
      return;
    }

    setProofFile(file);
  };

  const handleSubmitOrder = async (event) => {
    event.preventDefault();

    if (isSubmittingOrder) return;

    setOrderError("");

    if (!proofFile) {
      setOrderError("Attach a screenshot of your payment.");
      return;
    }

    setIsSubmittingOrder(true);

    try {
      /* Three steps, in this order:
         1. ask our backend for a signed, folder-scoped upload
         2. send the file straight to Cloudinary (never through our API)
         3. hand the resulting public id to our order endpoint, which
            verifies the asset exists and belongs to this account */
      const signatureResponse = await createProofUploadSignature();
      const signature = signatureResponse?.data;

      if (!signature?.uploadUrl) {
        throw new Error(
          "Could not start the upload. Please try again."
        );
      }

      await uploadPaymentProof(signature, proofFile);

      /* No paymentReference: checkout does not ask for a UTR. The
         screenshot is the proof, and the server keys anti-reuse off its
         content hash instead. */
      /* effectiveSize, not selectedSize: the price shown to the buyer and the
         specs beside it were both resolved for the effective size, so the order
         has to be placed for that same size or they would pay for one and
         receive another. */
      const orderResponse = await placeMerchOrder({
        itemId: activeMerch.id,
        size: effectiveSize,
        quantity,
        proofPublicId: signature.publicId,
      });

      setPlacedOrder(orderResponse?.data || null);
    } catch (error) {
      setOrderError(error.message);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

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

  /* ── Page scroll lock ────────────────────────────────────────
     The shared reference-counted lock, not a local
     `document.body.style.overflow = "hidden"`.

     This used to capture the previous overflow and restore it on close, which is
     the exact pattern useScrollLock exists to replace. Two problems with doing it
     locally: it only touched `body` while the shared lock sets `html` AND `body`
     and additionally pins the scroll offset (needed because this app lets body's
     overflow propagate to the viewport, so overflow alone does not reliably stop
     the wheel); and because it restored a captured value, closing this modal
     while another overlay was still open wrote back the value it happened to
     capture, either freeing the page underneath a live overlay or leaving it
     frozen with nothing open.

     The counter handles overlap in any order: the page unlocks only once every
     overlay has released. Both modals on this page are declared here, so the
     payment dialog holds its own lock rather than depending on the shop sheet
     beneath it keeping one. */
  useScrollLock(isShopModalOpen);
  useScrollLock(isPaymentModalOpen);

  useEffect(() => {
    if (!isShopModalOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsShopModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isShopModalOpen]);

  // Add Escape handler for payment modal
  useEffect(() => {
    if (!isPaymentModalOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmittingOrder) {
        closePaymentModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPaymentModalOpen, isSubmittingOrder]);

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

            {/* Same thin stroked controls as the HeroSection carousel. Merch
                keeps its own positioning classes because these are anchored to
                the turntable's featured slot rather than an image frame. */}
            <button
              type="button"
              className="carousel-arrow carousel-arrow-prev mr-merch-carousel-arrow mr-merch-carousel-arrow--prev"
              onClick={handlePreviousMerch}
              disabled={isRotating || isExpanding}
              aria-label="Show previous merchandise"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.7"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              >
                <path d="M20 12H5" />
                <path d="M10 7L5 12L10 17" />
              </svg>
            </button>

            <button
              type="button"
              className="carousel-arrow carousel-arrow-next mr-merch-carousel-arrow mr-merch-carousel-arrow--next"
              onClick={handleNextMerch}
              disabled={isRotating || isExpanding}
              aria-label="Show next merchandise"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.7"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              >
                <path d="M4 12h15" />
                <path d="M14 7l5 5-5 5" />
              </svg>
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
              Wear the rhythm. Carry the legacy.
              <br className="mr-merch-desktop-break" />
              A little heritage, a little attitude, and a whole lot of Mridang.
              <br className="mr-merch-desktop-break" />
              Made to live beyond the fest.
              <br className="mr-merch-desktop-break" />
              <span style={{ fontWeight: 'bold', marginTop: '0.5rem', display: 'block' }}>
                Old roots. New threads. Same soul.
              </span>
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
          {/* Mobile-only copy lives outside the scrolling panel, so the product
              details can scroll without carrying the close control away. */}
          <button
            type="button"
            className="mr-shop-modal-back mr-shop-modal-back--mobile"
            onClick={closeShopModal}
            aria-label="Close merchandise details"
          >
            ←
          </button>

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

            {/* Shown right above the CTA it disables, so the reason the button
                is dead is next to the button rather than elsewhere on the page. */}
            {catalogueError && (
              <p className="mr-shop-price-error" role="alert">
                Merch prices could not be loaded, so ordering is
                unavailable right now. Please refresh, or contact the
                organisers if it keeps happening.
              </p>
            )}

            <button
              type="button"
              className="mr-shop-modal-cta"
              onClick={handleProceedToPayment}
              disabled={!isPricingReady}
              aria-disabled={!isPricingReady}
            >
              <span>
                {catalogueError
                  ? "UNAVAILABLE"
                  : isPricingReady
                    ? "SHOP NOW"
                    : "LOADING..."}
              </span>
            </button>
          </section>
        </div>

        {/* =====================================================
            PAYMENT — second stage, opened from SHOP NOW above.

            Deliberately does NOT reuse the .mr-shop-modal-* classes.
            Those are built for a wide, two-column panel that slides up
            from the bottom, and forcing a payment form into that shape
            fought the layout. This is its own narrow, centred, single
            column dialog.
        ====================================================== */}
        <div
          className={`mr-pay-overlay ${isPaymentModalOpen ? "show" : ""}`}
          onClick={closePaymentModal}
          aria-hidden={!isPaymentModalOpen}
        >
          <section
            className="mr-pay-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Complete your payment"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="mr-pay-head">
              <h2>{placedOrder ? "ORDER RECEIVED" : "COMPLETE PAYMENT"}</h2>

              <button
                type="button"
                className="mr-pay-close"
                onClick={closePaymentModal}
                aria-label="Close payment"
              >
                ×
              </button>
            </header>

            {placedOrder ? (
              /* The order is saved but NOT yet verified - saying
                 "confirmed" would be wrong, an organiser still has to
                 check the payment. */
              <div className="mr-pay-body">
                <p className="mr-pay-note">
                  Your order code is{" "}
                  <strong>{placedOrder.orderCode}</strong>. We&apos;ll verify
                  your payment and confirm shortly. Keep this code handy when
                  collecting your merchandise at the fest.
                </p>

                <dl className="mr-pay-summary">
                  <div>
                    <dt>Item</dt>
                    <dd>{placedOrder.item?.label}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{placedOrder.size}</dd>
                  </div>
                  <div>
                    <dt>Quantity</dt>
                    <dd>{placedOrder.quantity}</dd>
                  </div>
                  <div>
                    <dt>Amount</dt>
                    <dd>₹{placedOrder.totalAmount}/-</dd>
                  </div>
                  <div>
                    <dt>Verification</dt>
                    <dd>{placedOrder.paymentStatus}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  className="mr-pay-submit"
                  onClick={closePaymentModal}
                >
                  DONE
                </button>
              </div>
            ) : (
              <form className="mr-pay-body" onSubmit={handleSubmitOrder}>
                {/* QR on the left, quantity stepper on the right. */}
                <div className="mr-pay-row">
                  <div className="mr-pay-qr">
                    <img src={paymentQr} alt="Scan this UPI QR code to pay" />
                  </div>

                  <div className="mr-pay-qty">
                    <label htmlFor="merch-quantity" className="mr-pay-label">Quantity</label>

                    <div className="mr-pay-stepper">
                      <button
                        type="button"
                        onClick={decreaseQuantity}
                        disabled={quantity <= 1}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>

                      {/* Read-only text, not a number input: the value is
                          only ever changed by the two buttons, and a
                          spinner would allow 0 or a pasted 999. */}
                      <output id="merch-quantity" aria-live="polite">{quantity}</output>

                      <button
                        type="button"
                        onClick={increaseQuantity}
                        disabled={quantity >= MAX_QUANTITY}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <span className="mr-pay-qty-cap">
                      Max {MAX_QUANTITY} per order
                    </span>
                  </div>
                </div>

                <p className="mr-pay-amount">
                  Scan &amp; pay <strong>₹{orderTotal}/-</strong>
                </p>

                <dl className="mr-pay-summary">
                  <div>
                    <dt>Item</dt>
                    <dd>{activeMerch.label}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>
                      {/* effectiveSize so the code and the name below it always
                          describe the same size, and both match what is ordered. */}
                      {effectiveSize} — {selectedSizeInfo.name}
                    </dd>
                  </div>
                  <div>
                    <dt>Unit price</dt>
                    <dd>₹{selectedSizeInfo.price}/-</dd>
                  </div>
                </dl>

                <div className="mr-pay-field">
                  <label htmlFor="merch-payment-proof" className="mr-pay-label">Payment screenshot</label>

                  <input
                    id="merch-payment-proof"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                    onChange={handleProofFileChange}
                    className="mr-pay-file"
                    required
                    aria-label="Upload payment screenshot"
                  />

                  {proofFile && (
                    <p className="mr-pay-hint">Attached: {proofFile.name}</p>
                  )}
                </div>

                {orderError && (
                  <p className="mr-pay-error">{orderError}</p>
                )}

                <button
                  type="submit"
                  className="mr-pay-submit"
                  disabled={isSubmittingOrder}
                >
                  {isSubmittingOrder ? "SUBMITTING..." : "SUBMIT ORDER"}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode="login"
      />

      <Footer showCountdown={false} />
    </>
  );
}
