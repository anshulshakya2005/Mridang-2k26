import { useRef, useState,useEffect } from "react";
import { flushSync } from "react-dom";
import { useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import  EVENT from "../assets/events/EVENTS.png";
import mridang from "../assets/events/Group 3.png";
import "./Events.css";
import { MdOutlineSearch } from "react-icons/md";
import { Button } from "../components/ui/Button";
import AuthModal from "../components/AuthModal";
import { useAuth } from "../context/AuthContext";
import { registerForEvent } from "../lib/authApi";
import { useScrollLock } from "../hooks/useScrollLock";
import { getEventPosterUrl } from "../utils/cloudinary";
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
    id: "rang-e-rivayat",
    title: "RANG-E-RIVAYAT",
    dateTime: "Oct 1 · 10:00 AM",
    venue: "IIIT Una Campus",
    participationType: "Only for IIIT Una Students",
    teamSize: "Individual",
    internalOnly: true,
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788258359/artexhibitionimage.png",
    prizes: {
      first: "₹10,000",
      second: "₹8,000", 
      third: "₹7,000",
      total: "₹25,000"
    },
    fee: "",
    format: "Individual",
    maxMembers: 1,
    description: "A vibrant art exhibition showcasing traditional and contemporary artistic expressions through paintings, sculptures, and mixed media",
    rules: [
      "Walk-in event open to all fest participants",
      "Artwork must be original and created by the participant",
      "Multiple categories: Traditional, Contemporary, Digital Art",
      "Judging based on creativity, technique, and originality",
      "Art supplies to be brought by participants"
    ],
    eventType: "internal"
  },
  {
    id: "andaaz-fashion-show",
    title: "ANDAAZ",
    dateTime: "Oct 1 · 8:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All Fest Participants",
    teamSize: "Individual",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788258359/fashionshowimage.png",
    modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788285530/fashion1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788285530/fashion2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788285531/fashion3.png"
    ],
    prizes: {
      mrMridang: "₹2,500",
      mrsMridang: "₹2,500",
      total: "₹5,000"
    },
    fee: "₹300",
    format: "",
    maxMembers: 1,
    description: "The ultimate fashion and style competition celebrating creativity, confidence, and runway presence",
    rules: [
      "Walk-in event format",
      "Outsiders cannot travel solely to attend Fashion Show",
      "Outsiders already entering the fest may participate",
      "After Round 1, 10 participants are shortlisted", 
      "Approximately 1-hour slot duration",
      "Original outfits and creative styling encouraged"
    ],
    eventType: "internal"
  },
  {
    id: "raqs-e-taal",
    title: "RAQS-E-TAAL",
    dateTime: "Oct 2 · 5:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All",
    teamSize: "1-20 members",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788277834/dancerdenimage.png",
    modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/dance1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/dance2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287495/dance3.png"
    ],
    prizes: {
      first: "₹20,000",
      second: "₹15,000",
      third: "₹10,000", 
      total: "₹45,000"
    },
    fee: "₹800",
    format: "Team (1-20 members)",
    requiresTeamName: true,
    minMembers: 1,
    maxMembers: 20,
    description: "Dance competition showcasing classical, folk, contemporary and fusion dance forms with creative choreography",
    rules: [
      "Team size: 1-20 members",
      "Total performances: 14",
      "Performance duration: approximately 10 minutes",
      "Event slot: approximately 2.5 hours",
      "All dance forms welcome: Classical, Folk, Contemporary, Fusion",
      "Original choreography required",
      "Props and costumes allowed with prior approval"
    ],
    eventType: "external",
    participantCapacity: "To be finalized against final schedule"
  },
  {
    id: "kalamkar",
    title: "KALAMKAR",
    dateTime: "Oct 1 · 5:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All",
    teamSize: "1-2 members",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788258359/rapimage.png",
    modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788286323/rap11.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788286322/rap12.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788286318/rap13.png"
    ],
    prizes: {
      first: "₹10,000",
      second: "₹8,000",
      third: "₹7,000",
      total: "₹25,000"
    },
    fee: "₹300",
    format: "Team/Group (1-2 members)",
    maxMembers: 2,
    requiresTeamName: true,
    description: "Rap and hip-hop showcase celebrating lyrical prowess, flow, and original musical composition",
    rules: [
      "Team size: 1-2 members",
      "Total performances: 14",
      "Outside performances: 5 (max 10 outside participants)",
      "Performance time: approximately 7 minutes",
      "Event duration: approximately 2 hours",
      "Original compositions preferred",
      "Backing tracks allowed",
      "Explicit content subject to review"
    ],
    eventType: "external"
  },
  {
    id: "battle-of-bands",
    title: "BATTLE OF BANDS",
    dateTime: "Sep 30 · 7:30 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All",
    teamSize: "4-10 members",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788258359/battleofbandsimage.png",
     modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788423374/bob1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788423372/bob2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788423372/bob3.png"
    ],
    prizes: {
      first: "₹22,000",
      second: "₹15,000",
      third: "₹13,000",
      total: "₹50,000"
    },
    fee: "₹1,200",
    format: "Band/Team (4-10 members)",
    requiresTeamName: true,
    minMembers: 4,
    maxMembers: 10,
    description: "The ultimate musical showdown for bands to showcase their talent, originality, and stage presence",
    rules: [
      "Total bands: 12",
      "Outside bands: 5 (max 50 outside participants)",
      "Band size: 4-10 members",
      "Performance slot: approximately 4 hours",
      "Band performance time: 20 minutes",
      "Sponsor/brand component: 20 minutes",
      "Original compositions preferred",
      "All instruments allowed"
    ],
    eventType: "external"
  },
  {
    id: "raag-samarpan",
    title: "RAAG SAMARPAN",
    dateTime: "Oct 3 · 5:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Only for IIIT Una Students",
    teamSize: "Solo/Duo",
    internalOnly: true,
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788258359/raagimage.png",
    modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287244/raag11.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287244/raag12.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287244/raag13.png"
    ],
    prizes: {
      first: "₹6,000",
      second: "₹4,000",
      total: "₹10,000"
    },
    fee: "₹500",
    format: "Solo/Group",
    maxMembers: 2,
    description: "Classical music competition honoring traditional Indian musical heritage through vocal and instrumental performances",
    rules: [
      "Solo or group performance (max 4 members)",
      "Performance time: 10-15 minutes",
      "Classical instruments and vocals",
      "Traditional ragas preferred",
      "Fusion with classical base allowed",
      "Accompanists allowed"
    ],
    eventType: "internal"
  },
  {
    id: "alfaz",
    title: "ALFAZ",
    dateTime: "Oct 2 · 7:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All",
    teamSize: "Individual",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788277870/mushairaimage.jpg",
     modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788423372/kavi1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/kavi2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287495/kavi3.png"
    ],
    prizes: {
      first: "₹10,000",
      second: "₹8,000", 
      third: "₹7,000",
      total: "₹25,000"
    },
    fee: "₹300",
    format: "Solo",
    maxMembers: 1,
    description: "Poetry and spoken word competition celebrating the power of language through Kavi Sammelan and Mushaira",
    rules: [
      "Solo participation event",
      "Total performance slots: 12",
      "Outside participation: 5 (max 5 outside participants)",
      "Event structure: 30-minute Mushaira + 1.5-hour Kavi Sammelan",
      "Performance time: 7 minutes per performance",
      "Original compositions only",
      "Multiple languages accepted: Hindi, Urdu, English"
    ],
    eventType: "external"
  },
  {
    id: "ishtehaar",
    title: "ISHTEHAAR",
    dateTime: "Oct 3 · 4:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All Fest Participants",
    teamSize: "2-5 members",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788282642/ishtehaarimage.jpg",
    modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788423372/ad1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/ad2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287495/ad3.png"
    ],
    prizes: {
      first: "₹3,000",
      second: "₹2,000",
      third: "₹1,000",
      total: "₹6,000"
    },
    fee: "₹400",
    format: "Team (2-5 members)",
    requiresTeamName: true,
    minMembers: 2,
    maxMembers: 5,
    description: "Creative advertising and marketing competition for innovative campaigns and brand strategies",
    rules: [
      "Team size: 2-5 members",
      "Presentation time: 8 minutes",
      "Digital submissions required",
      "Real or fictional brands allowed",
      "Creative concept and execution judged",
      "Multimedia presentations encouraged"
    ],
    eventType: "internal"
  },
  {
    id: "murder-mystery",
    title: "ANTARDHAAN",
    dateTime: "Oct 2 · 10:00 AM",
    venue: "IIIT Una Campus",
    participationType: "Open to All Fest Participants",
    teamSize: "2-4 members",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788277572/murdermysteryimage_1.png",
     modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/mm1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/mm2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287495/mm3.png"
    ],
    prizes: {
      first: "₹2,000",
      second: "₹1,500",
      third: "₹1,000",
      total: "₹4,500"
    },
    fee: "₹300",
    format: "Team (2-4 members)",
    requiresTeamName: true,
    minMembers: 2,
    maxMembers: 4,
    description: "Interactive mystery-solving competition testing analytical, deductive, and collaborative problem-solving skills",
    rules: [
      "Team size: 2-4 members",
      "Multiple rounds of clue-solving",
      "Time-bound challenges",
      "No external help or devices allowed",
      "Logical reasoning and teamwork essential",
      "Interactive gameplay format"
    ],
    eventType: "internal"
  },
  {
    id: "plot-twist",
    title: "PLOT TWIST",
    dateTime: "Oct 2 · 2:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Open to All Fest Participants",
    teamSize: "3 members (fixed)",
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788277469/plottwist.png",
     modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/pt1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/pt2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287495/pt3.png"
    ],
    prizes: {
      first: "₹2,000",
      second: "₹1,500",
      third: "₹1,000", 
      total: "₹4,500"
    },
    fee: "₹400",
    format: "Team (3 members)",
    requiresTeamName: true,
    fixedMembers: 3,
    description: "Creative storytelling competition with unexpected narrative challenges and spontaneous plot elements",
    rules: [
      "Team size: 3 members (fixed)",
      "Story duration: 10 minutes",
      "Surprise elements will be provided during competition",
      "Adaptability and creativity are key",
      "Improvisation skills essential",
      "Multiple storytelling formats allowed"
    ],
    eventType: "internal"
  },
  {
    id: "e-sports-championship",
    title: "E-SPORTS CHAMPIONSHIP",
    dateTime: "Oct 3 · 2:00 PM",
    venue: "IIIT Una Campus",
    participationType: "Only for IIIT Una Students",
    teamSize: "Team (varies by game)",
    internalOnly: true,
    image: "https://res.cloudinary.com/uyzjt43r/image/upload/v1788258359/fifaimage.png",
     modalImages: [
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/game1.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287496/game2.png",
      "https://res.cloudinary.com/uyzjt43r/image/upload/v1788287495/game3.png"
    ],
    prizes: {
      first: "₹1,000",
      second: "₹1,000",
      third: "₹1,000",
      total: "₹3,000"
    },
    fee: "₹500",
    format: "Team (5 members per team, varies by game)",
    description: "Ultimate gaming tournament featuring popular esports titles and competitive gaming across multiple platforms",
    rules: [
      "Team size: 5 members per team (varies by game)",
      "Multiple game categories: PUBG Mobile, Valorant, CS2, FIFA",
      "Knockout tournament format",
      "Own devices required for mobile games",
      "Fair play and anti-cheat policies strictly enforced",
      "Substitutes allowed with prior registration"
    ],
    eventType: "internal"
  }
];

export default function Events() {
  const { user } = useAuth();
  const location = useLocation();

  const [search, setSearch] = useState("");
const [selectedEvent, setSelectedEvent] = useState(null);
const [isModalOpen, setIsModalOpen] = useState(false);
const [isRegistering, setIsRegistering] = useState(false);
const [isAnimating, setIsAnimating] = useState(false);
const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

const [formData, setFormData] = useState({
  teamName: "",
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

// Handle deep linking - auto-open event from URL parameter
useEffect(() => {
  const searchParams = new URLSearchParams(location.search);
  const eventId = searchParams.get('event');
  
  if (eventId && !isModalOpen) {
    const event = events.find(e => e.id === eventId);
    if (event) {
      // Small delay to ensure the page is fully rendered
      setTimeout(() => {
        openModal(event);
      }, 100);
    }
  }
}, [location.search]);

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

// Allow Arrow Up / Arrow Down keys to scroll the active modal screen
useEffect(() => {
  if (!isModalOpen) return;

  const handleArrowScroll = (event) => {
  
    const target = event.target;
    const tagName = target?.tagName?.toLowerCase();

    if (
      tagName === "input" ||
      tagName === "textarea" ||
      tagName === "select"
    ) {
      return;
    }

    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp"
    ) {
      return;
    }

    const scrollContainer = isRegistering
      ? registrationScreenRef.current
      : modalRef.current?.querySelector(".event-modal-body");

    if (!scrollContainer) return;

    event.preventDefault();

    const scrollAmount = 80;

    scrollContainer.scrollBy({
      top: event.key === "ArrowDown"
        ? scrollAmount
        : -scrollAmount,
      behavior: "smooth",
    });
  };

  document.addEventListener("keydown", handleArrowScroll);

  return () => {
    document.removeEventListener("keydown", handleArrowScroll);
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
    teamName: "",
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
    // For team events, send teamName; for individual events, send name fields
    ...(selectedEvent?.requiresTeamName
      ? { teamName: formData.teamName }
      : {
          firstName: formData.firstName,
          middleName: formData.middleName,
          lastName: formData.lastName,
        }),
    // Handle different member scenarios
    numberOfMembers: selectedEvent?.fixedMembers
      ? selectedEvent.fixedMembers
      : selectedEvent?.maxMembers === 1
      ? 1
      : (formData.numberOfMembers
          ? Number(formData.numberOfMembers)
          : 0),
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
    teamName: "",
    firstName: "",
    middleName: "",
    lastName: "",
    email: user.email || "",
    phone: user.phone || "",
    institution: user.college || "",
    rollNumber: user.rollNo || "",
    // Pre-fill numberOfMembers based on event type
    numberOfMembers: selectedEvent?.fixedMembers 
      ? String(selectedEvent.fixedMembers)
      : selectedEvent?.maxMembers === 1 
      ? "1" 
      : selectedEvent?.minMembers
      ? String(selectedEvent.minMembers)
      : "",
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
  /* Display order: the IIIT Una-only events sit at the END of the grid,
     in this exact order. Everything else keeps the array order above.
     filter() returns a fresh array, so sorting it cannot disturb `events`. */
  const internalOnlyOrder = [
    "e-sports-championship",
    "raag-samarpan",
    "rang-e-rivayat",
  ];

  const filteredEvents = events
    .filter((event) =>
      event.title.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      const aIndex = internalOnlyOrder.indexOf(a.id);
      const bIndex = internalOnlyOrder.indexOf(b.id);

      if (aIndex === -1 && bIndex === -1) return 0;
      if (aIndex === -1) return -1;
      if (bIndex === -1) return 1;

      return aIndex - bIndex;
    });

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

          <img
            className="event-image"
            src={event.image}
            alt={event.title}
          />

          {event.internalOnly && (
            <span className="event-card-badge">
              IIIT Una Students Only
            </span>
          )}

          <h2 className="event-card-title">
            {event.title}
          </h2>

          <div className="event-details">
<div className="event-detail-row">
  <span>Prize Pool</span>
  <span className="event-dash">-</span>
  <strong>{event.prizes?.total || event.prize || "TBA"}</strong>
</div>
<div className="event-detail-row">
  <span>Registration Fee</span>
  <span className="event-dash">-</span>
  <strong className="event-fee">
    {event.fee ? (
      <>
        {event.fee}/<br className="fee-break" />
        {event.format?.toLowerCase().includes("band")
          ? "band"
          : event.format?.toLowerCase().includes("team")
          ? "team"
          : "participant"}
      </>
    ) : (
      "Free"
    )}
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

    <div className="events-page-notes">
      <p className="events-note">
        In case of composite pass, fees are not applicable.
      </p>

      <p className="events-note events-note-internal">
        E-Sports Championship, Raag Samarpan &amp; Rang-e-Rivayat are only for
        IIIT Una students.
      </p>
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

          {selectedEvent?.modalImages ? (
            selectedEvent.modalImages.map((imageUrl, index) => (
              <img 
                key={index}
                src={imageUrl}
                alt={`${selectedEvent.title} image ${index + 1}`}
                className="event-modal-image"
              />
            ))
          ) : (
            <>
              <div className="event-modal-image-placeholder"></div>
              <div className="event-modal-image-placeholder"></div>
              <div className="event-modal-image-placeholder"></div>
            </>
          )}

        </div>


        <div className="event-modal-content">

          <h3>
            Event Description
          </h3>

          <p className="event-description">
            <strong>
              {selectedEvent?.title}
            </strong>{" "}
            {selectedEvent?.description || "Event description will be displayed here."}
          </p>


          <h3>
            Event Information
          </h3>

          <div className="event-facts">
            <div className="event-fact">
              <span className="event-fact-label">Entry Fee</span>

              <span className="event-fact-value">
                {selectedEvent?.fee || "Free"}
              </span>
            </div>

            <div className="event-fact event-fact-prize">
              <span className="event-fact-label">Total Prize Pool</span>

              <span className="event-fact-value">
                {selectedEvent?.prizes?.total || "TBA"}
              </span>
            </div>

            <div className="event-fact">
              <span className="event-fact-label">Date &amp; Time</span>

              <span className="event-fact-value">
                {selectedEvent?.dateTime || "TBA"}
              </span>
            </div>

            <div className="event-fact">
              <span className="event-fact-label">Venue</span>

              <span className="event-fact-value">
                {selectedEvent?.venue || "IIIT Una Campus"}
              </span>
            </div>

            <div className="event-fact">
              <span className="event-fact-label">Participation</span>

              <span className="event-fact-value">
                {selectedEvent?.participationType || "Open to All"}
              </span>
            </div>

            <div className="event-fact">
              <span className="event-fact-label">Team Size</span>

              <span className="event-fact-value">
                {selectedEvent?.teamSize || "Individual"}
              </span>
            </div>
          </div>


          <h3>
            PRIZES
          </h3>

          <div className="modal-prizes">
            {selectedEvent?.prizes?.first && (
              <div className="modal-prize-row">
                <span>• 1st PLACE</span>
                <span className="modal-prize-dash">-</span>
                <strong>{selectedEvent.prizes.first}</strong>
              </div>
            )}
            
            {selectedEvent?.prizes?.second && (
              <div className="modal-prize-row">
                <span>• 2nd PLACE</span>
                <span className="modal-prize-dash">-</span>
                <strong>{selectedEvent.prizes.second}</strong>
              </div>
            )}
            
            {selectedEvent?.prizes?.mrMridang && (
              <div className="modal-prize-row">
                <span>• MR. MRIDANG</span>
                <span className="modal-prize-dash">-</span>
                <strong>{selectedEvent.prizes.mrMridang}</strong>
              </div>
            )}
            
            {selectedEvent?.prizes?.mrsMridang && (
              <div className="modal-prize-row">
                <span>• MRS. MRIDANG</span>
                <span className="modal-prize-dash">-</span>
                <strong>{selectedEvent.prizes.mrsMridang}</strong>
              </div>
            )}
            
            {selectedEvent?.prizes?.third && (
              <div className="modal-prize-row">
                <span>• 3rd PLACE</span>
                <span className="modal-prize-dash">-</span>
                <strong>{selectedEvent.prizes.third}</strong>
              </div>
            )}
            
            {selectedEvent?.prizes?.working && !selectedEvent?.prizes?.first && !selectedEvent?.prizes?.mrMridang && (
              <div className="modal-prize-row">
                <span>• PRIZE POOL</span>
                <span className="modal-prize-dash">-</span>
                <strong>{selectedEvent.prizes.working}</strong>
              </div>
            )}

          </div>


          <h3 className="eligibility-heading">
            Event Details & Rules
          </h3>

          <div className="event-rules">

            {selectedEvent?.rules?.map((rule, index) => (
              <p key={index}>• {rule}</p>
            )) || <p>• Event rules will be displayed here.</p>}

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

        {/* TEAM NAME OR INDIVIDUAL NAME */}
        {selectedEvent?.requiresTeamName ? (
          <div className="registration-field registration-full-row">
            <label htmlFor="event-reg-teamName">Team Name</label>

            <input
              id="event-reg-teamName"
              type="text"
              name="teamName"
              placeholder="Enter your team name"
              value={formData.teamName}
              onChange={handleFormChange}
              required
            />
          </div>
        ) : (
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
        )}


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
        {selectedEvent?.maxMembers !== 1 && !selectedEvent?.fixedMembers && (
          <div className="registration-field registration-full-row">
            <label htmlFor="event-reg-numberOfMembers">No. of Members</label>

            {selectedEvent?.maxMembers === 2 ? (
              <select
                id="event-reg-numberOfMembers"
                name="numberOfMembers"
                value={formData.numberOfMembers}
                onChange={handleFormChange}
                required
              >
                <option value="" disabled>
                  Choose Solo or Duo
                </option>
                <option value="1">1 (Solo)</option>
                <option value="2">2 (Duo)</option>
              </select>
            ) : (
              <div className="number-stepper">
                <button
                  type="button"
                  className="stepper-btn stepper-minus"
                  onClick={() => {
                    const min = selectedEvent?.minMembers || 1;
                    const current = Number(formData.numberOfMembers) || min;
                    if (current > min) {
                      setFormData(prev => ({ 
                        ...prev, 
                        numberOfMembers: String(current - 1) 
                      }));
                    }
                  }}
                  disabled={
                    !formData.numberOfMembers || 
                    Number(formData.numberOfMembers) <= (selectedEvent?.minMembers || 1)
                  }
                  aria-label="Decrease number of members"
                >
                  −
                </button>
                
                <input
                  id="event-reg-numberOfMembers"
                  type="number"
                  name="numberOfMembers"
                  value={formData.numberOfMembers}
                  onChange={(e) => {
                    const value = e.target.value;
                    const min = selectedEvent?.minMembers || 1;
                    const max = selectedEvent?.maxMembers || 10;
                    const num = Number(value);
                    
                    // Allow empty for typing, or valid range
                    if (value === '' || (num >= min && num <= max)) {
                      handleFormChange(e);
                    }
                  }}
                  min={selectedEvent?.minMembers || 1}
                  max={selectedEvent?.maxMembers || 10}
                  placeholder={`${selectedEvent?.minMembers || 1}-${selectedEvent?.maxMembers || 10}`}
                  required
                  className="stepper-input"
                  aria-label="Number of team members"
                />
                
                <button
                  type="button"
                  className="stepper-btn stepper-plus"
                  onClick={() => {
                    const max = selectedEvent?.maxMembers || 10;
                    const current = Number(formData.numberOfMembers) || (selectedEvent?.minMembers || 1) - 1;
                    if (current < max) {
                      setFormData(prev => ({ 
                        ...prev, 
                        numberOfMembers: String(current + 1) 
                      }));
                    }
                  }}
                  disabled={
                    formData.numberOfMembers && 
                    Number(formData.numberOfMembers) >= (selectedEvent?.maxMembers || 10)
                  }
                  aria-label="Increase number of members"
                >
                  +
                </button>
              </div>
            )}
          </div>
        )}
        
        {/* FIXED MEMBERS - Hidden field for Plot Twist */}
        {selectedEvent?.fixedMembers && (
          <input
            type="hidden"
            name="numberOfMembers"
            value={selectedEvent.fixedMembers}
          />
        )}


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