import { useRef, useState,useEffect } from "react";
import { flushSync } from "react-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import starNightImage from "../assets/events/event1.png";
import  EVENT from "../assets/events/EVENTS.png";
import mridang from "../assets/events/Group 3.png";
import "./Events.css";
import { MdOutlineSearch } from "react-icons/md";
import { Button } from "../components/ui/Button";
import AuthModal from "../components/AuthModal";
import { useAuth } from "../context/AuthContext";
import { registerForEvent } from "../lib/authApi";
import { useScrollLock } from "../hooks/useScrollLock";
/* Each entry carries an explicit `id`, used as the React key for the grid.

   The key used to be `${event.title}-${index}`, and the titles here are NOT
   unique - the same four events repeat across three rows as placeholder content -
   so uniqueness rested entirely on the array index. The grid is filtered by the
   search box, which shifts every index as the user types, so React was matching
   a card against a different event's previous state on each keystroke.

   `id` is presentation only. What identifies an event to the backend is still
   `title`, sent as eventTitle by handleSubmit and validated server-side, so
   adding this changes nothing about registration. */
const events = [
  {
    id: "star-night-1",
    title: "STAR-NIGHT",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "battle-of-bands-1",
    title: "BATTLE OF BANDS",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "dancers-den-1",
    title: "DANCERS DEN",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "rap-showcase-1",
    title: "RAP SHOWCASE",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },

  // Row 2
  {
    id: "star-night-2",
    title: "STAR-NIGHT",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "battle-of-bands-2",
    title: "BATTLE OF BANDS",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "dancers-den-2",
    title: "DANCERS DEN",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "rap-showcase-2",
    title: "RAP SHOWCASE",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },

  // Row 3
  {
    id: "star-night-3",
    title: "STAR-NIGHT",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    id: "battle-of-bands-3",
    title: "BATTLE OF BANDS",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
];

export default function Events() {
  const { user } = useAuth();

  const [search, setSearch] = useState("");
const [selectedEvent, setSelectedEvent] = useState(null);
const [isModalOpen, setIsModalOpen] = useState(false);
const [isRegistering, setIsRegistering] = useState(false);
const [isAnimating, setIsAnimating] = useState(false);
const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

const [formData, setFormData] = useState({
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  phone: "",
  institution: "",
  rollNumber: "",
  numberOfMembers: "",
  performanceLink: "",
  referralCode: "",
  message: "",
});

const [isSubmitting, setIsSubmitting] = useState(false);
const [formError, setFormError] = useState("");
const modalRef = useRef(null);
const registerButtonRef = useRef(null);
const registrationScreenRef = useRef(null);

const registrationMorphRef = useRef(null);

/* NEW */
const registrationMorphLabelRef = useRef(null);
const registrationTitleRef = useRef(null);

const registrationAnimationRef = useRef(null);

/* NEW */
const registrationLabelAnimationRef = useRef(null);

// Store the previously focused element
const previouslyFocusedRef = useRef(null);

// Prevent background scrolling when modal is open
/* Shared reference-counted lock — see useScrollLock. Managing overflow here
   directly used to fight the auth modal and the nav drawer, since whichever
   cleanup ran last decided the page's final scroll state. */
useScrollLock(isModalOpen);

// Handle Escape key and focus management
useEffect(() => {
  if (!isModalOpen) return;

  // Store the element that had focus before modal opened
  if (!previouslyFocusedRef.current) {
    previouslyFocusedRef.current = document.activeElement;
  }

  // Focus the modal
  const modalElement = modalRef.current;
  if (modalElement && !isRegistering) {
    modalElement.setAttribute('tabIndex', '-1');
    modalElement.focus();
  }

  // Handle Escape key
  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  document.addEventListener('keydown', handleEscape);

  return () => {
    document.removeEventListener('keydown', handleEscape);
    
    // Return focus to previously focused element
    if (previouslyFocusedRef.current && previouslyFocusedRef.current.focus) {
      previouslyFocusedRef.current.focus();
      previouslyFocusedRef.current = null;
    }
  };
}, [isModalOpen, isRegistering]);


const handleFormChange = (e) => {
  const { name, value } = e.target;

  setFormData((prev) => ({
    ...prev,
    [name]: value,
  }));
};

const resetRegistrationForm = () => {
  setFormData({
    firstName: "",
    middleName: "",
    lastName: "",
    email: user?.email || "",
    phone: user?.phone || "",
    institution: user?.college || "",
    rollNumber: user?.rollNo || "",
    numberOfMembers: "",
    performanceLink: "",
    referralCode: "",
    message: "",
  });
};

const handleSubmit = async (e) => {
  e.preventDefault();

  if (isSubmitting) return;

  // Contact fields (email/phone/institution/rollNumber) are locked
  // to the logged-in user's account and are not sent as free text -
  // the backend always fills those from the authenticated session.
  const payload = {
    eventTitle: selectedEvent?.title || "",
    firstName: formData.firstName,
    middleName: formData.middleName,
    lastName: formData.lastName,
    numberOfMembers: formData.numberOfMembers
      ? Number(formData.numberOfMembers)
      : 0,
    performanceLink: formData.performanceLink,
    referralCode: formData.referralCode,
    message: formData.message,
  };

  try {
    setIsSubmitting(true);
    setFormError("");

    const data = await registerForEvent(payload);

    alert(data?.message || "Registration successful!");

    resetRegistrationForm();
    backToEventDetails();
  } catch (error) {
    /* Dev-only. The failure is already surfaced to the user through
       setFormError below, so this logged nothing they could not see -
       it only added a copy of the server's error to the production
       console, where it is readable by anything running on the page and
       useful to nobody. Kept behind import.meta.env.DEV because it is
       genuinely handy while working on the form; Vite folds the branch
       away entirely in a production build. */
    if (import.meta.env.DEV) {
      console.error("Registration error:", error);
    }

    setFormError(
      error.message || "Registration failed. Please try again."
    );
  } finally {
    setIsSubmitting(false);
  }
};

const getRegisterGeometry = () => {
  const modal = modalRef.current;
  const button = registerButtonRef.current;

  if (!modal || !button) return null;

  const modalRect = modal.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();

  return {
    left:
      buttonRect.left -
      modalRect.left -
      modal.clientLeft,

    top:
      buttonRect.top -
      modalRect.top -
      modal.clientTop,

    width: buttonRect.width,
    height: buttonRect.height,

    modalWidth: modal.clientWidth,
    modalHeight: modal.clientHeight,
  };
};
const getRegistrationTitleGeometry = () => {
  const modal = modalRef.current;
  const title = registrationTitleRef.current;

  if (!modal || !title) return null;

  const modalRect = modal.getBoundingClientRect();
  const titleRect = title.getBoundingClientRect();

  return {
    left:
      titleRect.left -
      modalRect.left -
      modal.clientLeft +
      titleRect.width / 2,

    top:
      titleRect.top -
      modalRect.top -
      modal.clientTop +
      titleRect.height / 2,
  };
};

const cancelRegistrationAnimation = () => {
  const morphAnimation = registrationAnimationRef.current;
  const labelAnimation = registrationLabelAnimationRef.current;

  if (morphAnimation) {
    morphAnimation.onfinish = null;
    morphAnimation.oncancel = null;

    morphAnimation.cancel();

    registrationAnimationRef.current = null;
  }

  if (labelAnimation) {
    labelAnimation.onfinish = null;
    labelAnimation.oncancel = null;

    labelAnimation.cancel();

    registrationLabelAnimationRef.current = null;
  }
};


const openRegistrationForm = () => {
  if (isAnimating || isRegistering) return;

  // Registration requires an account - if the visitor isn't
  // logged in, send them to the login modal instead of the form.
  if (!user) {
    setIsAuthModalOpen(true);
    return;
  }

  // Prefill + lock the fields that come from the verified
  // account rather than free text.
  setFormError("");
  setFormData((prev) => ({
    ...prev,
    email: user.email || "",
    phone: user.phone || "",
    institution: user.college || "",
    rollNumber: user.rollNo || "",
  }));

  const morph = registrationMorphRef.current;
  const label = registrationMorphLabelRef.current;

  const geometry = getRegisterGeometry();
  const titleGeometry = getRegistrationTitleGeometry();

  if (!morph || !label || !geometry || !titleGeometry) return;

  setIsAnimating(true);

  cancelRegistrationAnimation();

  const {
    left,
    top,
    width,
    height,
    modalWidth,
    modalHeight,
  } = geometry;

  const startCenterX = left + width / 2;
  const startCenterY = top + height / 2;


  /* =========================================
     START FROM ORIGINAL REGISTER BUTTON
  ========================================= */

  morph.style.visibility = "visible";

  morph.style.left = `${left}px`;
  morph.style.top = `${top}px`;

  morph.style.width = `${width}px`;
  morph.style.height = `${height}px`;

  morph.style.borderRadius = "5px";


  /* =========================================
     REGISTER TEXT STARTING POSITION
  ========================================= */

  label.style.visibility = "visible";

  label.style.left = `${startCenterX}px`;
  label.style.top = `${startCenterY}px`;

  label.style.fontSize = "11px";
  label.style.letterSpacing = "0px";

  label.style.transform =
    "translate(-50%, -50%) scaleX(1)";


  /* Force browser to paint starting state */
  void morph.offsetWidth;


  /* =========================================
     BUTTON / PANEL ANIMATION
  ========================================= */

  const morphAnimation = morph.animate(
    [
      /* STEP 1 — Original REGISTER button */
      {
        left: `${left}px`,
        top: `${top}px`,

        width: `${width}px`,
        height: `${height}px`,

        borderRadius: "5px",

        offset: 0,
      },


      /* STEP 2 — Expand diagonally to inner boundary (10px inset) */
      {
        left: "10px",
        top: "10px",

        width: `${modalWidth - 20}px`,
        height: `${modalHeight - 10}px`,

        borderRadius: "18px 18px 0px 0px",

        offset: 1,
      },
    ],
    {
      duration: 950,

      easing: "cubic-bezier(0.65, 0, 0.35, 1)",

      fill: "forwards",
    }
  );


  /* =========================================
     REGISTER TEXT ANIMATION
  ========================================= */

  const labelAnimation = label.animate(
    [
      /* Original REGISTER */
      {
        left: `${startCenterX}px`,
        top: `${startCenterY}px`,

        fontSize: "11px",
        letterSpacing: "0px",

        transform:
          "translate(-50%, -50%) scaleX(1)",

        offset: 0,
      },


      /* Move into final REGISTER heading */
      {
        left: `${titleGeometry.left}px`,
        top: `${titleGeometry.top}px`,

        fontSize: "31px",
        letterSpacing: "1px",

        transform:
          "translate(-50%, -50%) scaleX(1)",

        offset: 1,
      },
    ],
    {
      duration: 950,

      easing: "cubic-bezier(0.65, 0, 0.35, 1)",

      fill: "forwards",
    }
  );


  registrationAnimationRef.current = morphAnimation;
  registrationLabelAnimationRef.current = labelAnimation;


  morphAnimation.onfinish = () => {

    /*
      Animated REGISTER has now reached
      the actual form REGISTER position.
    */

    flushSync(() => {
      setIsRegistering(true);
    });


    /* Swap animation with actual form */
    morph.style.visibility = "hidden";
    label.style.visibility = "hidden";


    morphAnimation.cancel();
    labelAnimation.cancel();

    registrationAnimationRef.current = null;
    registrationLabelAnimationRef.current = null;

    setIsAnimating(false);
  };
};


const backToEventDetails = () => {
  if (isAnimating || !isRegistering) return;

  const morph = registrationMorphRef.current;
  const geometry = getRegisterGeometry();

  if (!morph || !geometry) return;

  setIsAnimating(true);

  cancelRegistrationAnimation();

  const {
    left,
    top,
    width,
    height,
    modalWidth,
    modalHeight,
  } = geometry;


  /*
    Hide form first.

    Event details remain underneath,
    exactly like your desired video.
  */
  flushSync(() => {
    setIsRegistering(false);
  });


  /*
    Start temporary rectangle
    at inner boundary size (matching the registration screen).
  */
  morph.style.visibility = "visible";

  morph.style.left = "10px";
  morph.style.top = "10px";

  morph.style.width = `${modalWidth - 20}px`;
  morph.style.height = `${modalHeight - 10}px`;

  morph.style.borderRadius = "18px 18px 0px 0px";


  void morph.offsetWidth;


  const animation = morph.animate(
    [
      {
        left: "10px",
        top: "10px",
        width: `${modalWidth - 20}px`,
        height: `${modalHeight - 10}px`,
        borderRadius: "18px 18px 0px 0px",
      },

      {
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: "5px",
      },
    ],
    {
      duration: 650,
      easing: "cubic-bezier(0.65, 0, 0.35, 1)",
      fill: "forwards",
    }
  );


  registrationAnimationRef.current = animation;


  animation.onfinish = () => {
    morph.style.visibility = "hidden";

    animation.cancel();

    registrationAnimationRef.current = null;

    setIsAnimating(false);
  };
};


const openModal = (event) => {
  cancelRegistrationAnimation();

  setSelectedEvent(event);

  setIsRegistering(false);
  setIsAnimating(false);

  setIsModalOpen(true);

  if (registrationMorphRef.current) {
    registrationMorphRef.current.style.visibility = "hidden";
  }
};


const closeModal = () => {
  cancelRegistrationAnimation();

  setIsModalOpen(false);

  setIsRegistering(false);
  setIsAnimating(false);

  if (registrationMorphRef.current) {
    registrationMorphRef.current.style.visibility = "hidden";
  }
};
  const filteredEvents = events.filter((event) =>
    event.title.toLowerCase().includes(search.toLowerCase())
  );

 return (
    <>
    <Navbar/>
  <AuthModal
    isOpen={isAuthModalOpen}
    onClose={() => setIsAuthModalOpen(false)}
    initialMode="login"
  />
  <section className="events-page">

    <div className="events-header">

     <div className="events-brand">
  <img
    src={mridang}
    alt="Mridang"
    className="events-mridang-logo"
  />

  <img
    src={EVENT}
    alt="Events"
    className="events-title-logo"
  />
</div>

      <div className="events-search">
        <span><MdOutlineSearch /></span>

        <input
          type="text"
          placeholder="Search Event"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search events"
        />
      </div>

    </div>

    <div className="events-grid">

      {filteredEvents.map((event) => (

        <div
          className="event-card"
          key={event.id}
        >

          <h2 className="event-card-title">
            {event.title}
          </h2>

          <img
            className="event-image"
            src={event.image}
            alt={event.title}
          />

          <div className="event-details">
<div className="event-detail-row">
  <span>Prize Pool</span>
  <span className="event-dash">-</span>
  <strong>{event.prize}</strong>
</div>
<div className="event-detail-row">
  <span>Registration Fee</span>
  <span className="event-dash">-</span>
 <strong className="event-fee">
  {event.fee} /<br className="fee-break" />
  band
</strong>
</div>

          </div>

<Button
  variant="register"
  className="event-card-register"
  onClick={() => openModal(event)}
>
  REGISTER
</Button>
        </div>

      ))}

    </div>
<div
  className={`event-modal-overlay ${isModalOpen ? "show" : ""}`}
  onClick={closeModal}
>
<div
  ref={modalRef}
  className="event-modal"
  role="dialog"
  aria-modal="true"
  aria-label={selectedEvent?.title || "Event details"}
  onClick={(e) => e.stopPropagation()}
>

    {/* =========================================
        EVENT DETAILS VIEW
    ========================================= */}

<div className="event-modal-screen event-details-screen">

      <div className="event-modal-header">

        <button
          className="event-modal-back"
          onClick={closeModal}
          aria-label="Close event details"
        >
          ←
        </button>

        <h2>
          {selectedEvent?.title || ""}
        </h2>

<button
  ref={registerButtonRef}
  className="event-modal-register"
  onClick={openRegistrationForm}
>
  REGISTER
</button>

      </div>


      <div className="event-modal-body">

        <div className="event-modal-images">

          <div className="event-modal-image-placeholder"></div>

          <div className="event-modal-image-placeholder"></div>

          <div className="event-modal-image-placeholder"></div>

        </div>


        <div className="event-modal-content">

          <h3>
            Event Description
          </h3>

          <p className="event-description">
            <strong>
              {selectedEvent?.title}
            </strong>{" "}
            is a high-energy musical showdown where bands go head-to-head,
            competing through live performances, creativity, stage presence,
            and musical skill to claim the title of the ultimate band.
          </p>


          <h3>
            PRIZES
          </h3>

          <div className="modal-prizes">

            <div className="modal-prize-row">
              <span>• FIRST</span>
              <span className="modal-prize-dash">-</span>
              <strong>₹20,000/-</strong>
            </div>

            <div className="modal-prize-row">
              <span>• SECOND</span>
              <span className="modal-prize-dash">-</span>
              <strong>₹15,000/-</strong>
            </div>

            <div className="modal-prize-row">
              <span>• THIRD</span>
              <span className="modal-prize-dash">-</span>
              <strong>₹10,000/-</strong>
            </div>

          </div>


          <h3 className="eligibility-heading">
            Eligibility & Rules
          </h3>

          <div className="event-rules">

            <p>• Total bands: 12.</p>

            <p>• Band size: 4-10 members.</p>

            <p>• Performance Timing: 20 minutes per band.</p>

            <p>• Registration Fee: ₹1200/- per band.</p>

          </div>

        </div>

      </div>

    </div>

{/* =========================================
    REGISTER BUTTON -> MODAL MORPH
========================================= */}

<div
  ref={registrationMorphRef}
  className="registration-morph"
/>
<div
  ref={registrationMorphLabelRef}
  className="registration-morph-label"
>
  REGISTER
</div>
    {/* =========================================
        REGISTRATION FORM VIEW
    ========================================= */}

<div
  ref={registrationScreenRef}
 
  className={`event-modal-screen registration-screen ${
    isRegistering ? "registration-open" : ""
  }`}
>

      <div className="registration-header">

        <button
          className="registration-back"
          onClick={backToEventDetails}
          aria-label="Back to event details"
        >
          ←
        </button>

        <h2 ref={registrationTitleRef}>
          REGISTER
        </h2>

      </div>


      <form className="event-registration-form" onSubmit={handleSubmit}>

        {formError && (
          <p className="registration-error-message">{formError}</p>
        )}

        {/* ROW 1 */}
        <div className="registration-row registration-three-columns">

          <div className="registration-field">
            <label htmlFor="event-reg-firstName">First Name</label>

            <input
              id="event-reg-firstName"
              type="text"
              name="firstName"
              placeholder="Eg Neil"
              value={formData.firstName}
              onChange={handleFormChange}
              required
            />
          </div>


          <div className="registration-field">
            <label htmlFor="event-reg-middleName">
              Middle Name <span className="optional-text">(optional)</span>
            </label>

            <input
              id="event-reg-middleName"
              type="text"
              name="middleName"
              placeholder="Eg Nitin"
              value={formData.middleName}
              onChange={handleFormChange}
            />
          </div>


          <div className="registration-field">
            <label htmlFor="event-reg-lastName">Last Name</label>

            <input
              id="event-reg-lastName"
              type="text"
              name="lastName"
              placeholder="Eg Mukesh"
              value={formData.lastName}
              onChange={handleFormChange}
              required
            />
          </div>

        </div>


        {/* ROW 2 */}
        <div className="registration-row registration-two-columns">

          <div className="registration-field">
            <label htmlFor="event-reg-email">E-mail</label>

            <input
              id="event-reg-email"
              type="email"
              name="email"
              placeholder="example@gmail.com"
              value={formData.email}
              onChange={handleFormChange}
              readOnly
              title="Locked to your account email"
              className="registration-field-locked"
              required
            />
          </div>


          <div className="registration-field">
            <label htmlFor="event-reg-phone">Phone Number</label>

            <input
              id="event-reg-phone"
              type="tel"
              name="phone"
              placeholder="Eg 7932263350"
              value={formData.phone}
              onChange={handleFormChange}
              readOnly
              title="Locked to your account phone number"
              className="registration-field-locked"
              required
            />
          </div>

        </div>


        {/* ROW 3 */}
        <div className="registration-row registration-institution-row">

          <div className="registration-field">
            <label htmlFor="event-reg-institution">Intitution</label>

            <input
              id="event-reg-institution"
              type="text"
              name="institution"
              placeholder="Eg Indian Institute of Information Technology, Una"
              value={formData.institution}
              onChange={handleFormChange}
              readOnly
              title="Locked to your account college"
              className="registration-field-locked"
              required
            />
          </div>


          <div className="registration-field">
            <label htmlFor="event-reg-rollNumber">Roll Number</label>

            <input
              id="event-reg-rollNumber"
              type="text"
              name="rollNumber"
              placeholder="Eg 123BTEC456"
              value={formData.rollNumber}
              onChange={handleFormChange}
              readOnly
              title="Locked to your account roll number"
              className="registration-field-locked"
              required
            />
          </div>

        </div>


        {/* NO. OF MEMBERS */}
        <div className="registration-field registration-full-row">
          <label htmlFor="event-reg-numberOfMembers">No. of Members</label>

          <select
            id="event-reg-numberOfMembers"
            name="numberOfMembers"
            value={formData.numberOfMembers}
            onChange={handleFormChange}
            required
          >
            <option value="" disabled>
              Choose the total number of members in your band
            </option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
            <option value="6">6</option>
            <option value="7">7</option>
            <option value="8">8</option>
            <option value="9">9</option>
            <option value="10">10</option>
          </select>
        </div>


        {/* PERFORMANCE LINK */}
        <div className="registration-field registration-full-row">
          <label htmlFor="event-reg-performanceLink">
            Your Best Performance (Google Drive Link with access to all)
          </label>

          <input
            id="event-reg-performanceLink"
            type="url"
            name="performanceLink"
            placeholder="https://drive.google.com/file/"
            value={formData.performanceLink}
            onChange={handleFormChange}
          />
        </div>


        {/* REFERRAL CODE — optional, so no `required` and the label says so. */}
        <div className="registration-field registration-full-row">
          <label htmlFor="event-reg-referralCode">
            Referral Code (optional)
          </label>

          <input
            id="event-reg-referralCode"
            type="text"
            name="referralCode"
            placeholder="Campus ambassador code, if you have one"
            value={formData.referralCode}
            onChange={handleFormChange}
            maxLength={40}
          />
        </div>


        {/* MESSAGE */}
        <div className="registration-field registration-message">
          <label htmlFor="event-reg-message">
            Use this space to say whatever you want. If nothing comes to mind, tell us a joke. :)
          </label>

          <div className="registration-textarea-wrapper">
            <textarea
              id="event-reg-message"
              name="message"
              placeholder="All yours"
              value={formData.message}
              onChange={handleFormChange}
              maxLength={600}
            ></textarea>

            <span className="word-limit">max 100 words</span>
          </div>
        </div>


        {/* BUTTONS */}
        <div className="registration-actions">

          <button
            type="button"
            className="registration-discard"
            onClick={() => {
              resetRegistrationForm();
              backToEventDetails();
            }}
          >
            Discard
          </button>


          <button
            type="submit"
            className="registration-apply"
            disabled={isSubmitting}
          >
            {isSubmitting ? "SUBMITTING..." : "APPLY"}
          </button>

        </div>

      </form>

    </div>

  </div>
</div>
  </section>
  {/* No countdown in the mobile footer — it belongs on the landing page. */}
  <Footer showCountdown={false} />
  </>
);
}