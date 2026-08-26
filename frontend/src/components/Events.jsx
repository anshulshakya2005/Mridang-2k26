import React, { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import starNightImage from "../assets/events/event1.png";
import  EVENT from "../assets/events/EVENTS.png";
import mridang from "../assets/events/Group 3.png";
import "./Events.css";
const events = [
  {
    title: "STAR-NIGHT",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "BATTLE OF BANDS",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "DANCERS DEN",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "RAP SHOWCASE",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },

  // Row 2
  {
    title: "STAR-NIGHT",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "BATTLE OF BANDS",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "DANCERS DEN",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "RAP SHOWCASE",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },

  // Row 3
  {
    title: "STAR-NIGHT",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
  {
    title: "BATTLE OF BANDS",
    image: starNightImage,
    prize: "₹45,000/-",
    fee: "₹1399",
  },
];

export default function Events() {
  const [search, setSearch] = useState("");
const [selectedEvent, setSelectedEvent] = useState(null);
const [isModalOpen, setIsModalOpen] = useState(false);
const [isRegistering, setIsRegistering] = useState(false);
const [isAnimating, setIsAnimating] = useState(false);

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
  message: "",
});

const [isSubmitting, setIsSubmitting] = useState(false);
const modalRef = useRef(null);
const registerButtonRef = useRef(null);
const registrationScreenRef = useRef(null);

const registrationMorphRef = useRef(null);
const registrationAnimationRef = useRef(null);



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
    email: "",
    phone: "",
    institution: "",
    rollNumber: "",
    numberOfMembers: "",
    performanceLink: "",
    message: "",
  });
};

const handleSubmit = async (e) => {
  e.preventDefault();

  if (isSubmitting) return;

  const registrationApiUrl = import.meta.env.VITE_REGISTRATION_API_URL;

  if (!registrationApiUrl) {
    console.error(
      "Missing VITE_REGISTRATION_API_URL. Add it to your frontend .env file."
    );
    alert("Registration API URL is not configured yet.");
    return;
  }

  const payload = {
    ...formData,
    numberOfMembers: formData.numberOfMembers
      ? Number(formData.numberOfMembers)
      : 0,
    event: selectedEvent?.title || "",
  };

  try {
    setIsSubmitting(true);

    const response = await fetch(registrationApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    let data = {};

    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(
        data.message || data.error || "Registration failed. Please try again."
      );
    }

    console.log("Registration successful:", data);
    alert(data.message || "Registration successful!");

    resetRegistrationForm();
    backToEventDetails();
  } catch (error) {
    console.error("Registration error:", error);
    alert(error.message || "Registration failed. Please try again.");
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


const cancelRegistrationAnimation = () => {
  const oldAnimation = registrationAnimationRef.current;

  if (!oldAnimation) return;

  oldAnimation.onfinish = null;
  oldAnimation.oncancel = null;

  oldAnimation.cancel();

  registrationAnimationRef.current = null;
};


const openRegistrationForm = () => {
  if (isAnimating || isRegistering) return;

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
    START:
    exact REGISTER button rectangle
  */
  morph.style.visibility = "visible";

  morph.style.left = `${left}px`;
  morph.style.top = `${top}px`;

  morph.style.width = `${width}px`;
  morph.style.height = `${height}px`;

  morph.style.borderRadius = "5px";


  /*
    Force browser to paint the small rectangle first.
  */
  void morph.offsetWidth;


  const animation = morph.animate(
    [
      {
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: "5px",
      },

      {
        left: "0px",
        top: "0px",
        width: `${modalWidth}px`,
        height: `${modalHeight}px`,
        borderRadius: "24px 24px 0px 0px",
      },
    ],
    {
      duration: 720,
      easing: "cubic-bezier(0.65, 0, 0.35, 1)",
      fill: "forwards",
    }
  );


  registrationAnimationRef.current = animation;


  animation.onfinish = () => {

    /*
      Show actual form BEFORE removing
      expanding rectangle.
    */
    flushSync(() => {
      setIsRegistering(true);
    });


    morph.style.visibility = "hidden";

    animation.cancel();

    registrationAnimationRef.current = null;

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
    at FULL modal size.
  */
  morph.style.visibility = "visible";

  morph.style.left = "0px";
  morph.style.top = "0px";

  morph.style.width = `${modalWidth}px`;
  morph.style.height = `${modalHeight}px`;

  morph.style.borderRadius = "24px 24px 0px 0px";


  void morph.offsetWidth;


  const animation = morph.animate(
    [
      {
        left: "0px",
        top: "0px",
        width: `${modalWidth}px`,
        height: `${modalHeight}px`,
        borderRadius: "24px 24px 0px 0px",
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
        <span>⌕</span>

        <input
          type="text"
          placeholder="Search Event"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

    </div>

    <div className="events-grid">

      {filteredEvents.map((event, index) => (

        <div
          className="event-card"
          key={`${event.title}-${index}`}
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

<button
  className="event-register"
 onClick={() => openModal(event)}
>
  <span>REGISTER</span>
</button>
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
        >
          ←
        </button>

        <h2>REGISTER</h2>

      </div>


      <form className="event-registration-form" onSubmit={handleSubmit}>

        <div className="registration-row registration-three-columns">

          <div className="registration-field">
            <label>First Name</label>

            <input
              type="text"
              name="firstName"
              placeholder="First Name"
              value={formData.firstName}
              onChange={handleFormChange}
              required
            />
          </div>


          <div className="registration-field">
            <label>Middle Name</label>

            <input
              type="text"
              name="middleName"
              placeholder="Middle Name"
              value={formData.middleName}
              onChange={handleFormChange}
            />
          </div>


          <div className="registration-field">
            <label>Last Name</label>

            <input
              type="text"
              name="lastName"
              placeholder="Last Name"
              value={formData.lastName}
              onChange={handleFormChange}
              required
            />
          </div>

        </div>


        <div className="registration-row registration-two-columns">

          <div className="registration-field">
            <label>Email</label>

            <input
              type="email"
              name="email"
              placeholder="Email"
              value={formData.email}
              onChange={handleFormChange}
              required
            />
          </div>


          <div className="registration-field">
            <label>Phone Number</label>

            <input
              type="tel"
              name="phone"
              placeholder="Phone Number"
              value={formData.phone}
              onChange={handleFormChange}
              required
            />
          </div>

        </div>


        <div className="registration-row registration-two-columns">

          <div className="registration-field">
            <label>Institution</label>

            <input
              type="text"
              name="institution"
              placeholder="Institution"
              value={formData.institution}
              onChange={handleFormChange}
              required
            />
          </div>


          <div className="registration-field">
            <label>Roll Number</label>

            <input
              type="text"
              name="rollNumber"
              placeholder="Roll Number"
              value={formData.rollNumber}
              onChange={handleFormChange}
              required
            />
          </div>

        </div>


        <div className="registration-row registration-two-columns">

          <div className="registration-field">
            <label>Number of Members</label>

            <input
              type="number"
              name="numberOfMembers"
              placeholder="Number of Members"
              min="1"
              value={formData.numberOfMembers}
              onChange={handleFormChange}
              required
            />
          </div>


          <div className="registration-field">
            <label>Performance Link</label>

            <input
              type="url"
              name="performanceLink"
              placeholder="Performance Link"
              value={formData.performanceLink}
              onChange={handleFormChange}
            />
          </div>

        </div>


        <div className="registration-field registration-message">
          <label>Message / Description</label>

          <textarea
            name="message"
            placeholder="Write something..."
            value={formData.message}
            onChange={handleFormChange}
          ></textarea>
        </div>


        <div className="registration-actions">

          <button
            type="button"
            className="registration-discard"
            onClick={() => {
              resetRegistrationForm();
              backToEventDetails();
            }}
          >
            DISCARD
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
  <Footer/>
  </>
);
}