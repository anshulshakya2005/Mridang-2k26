import React, { useEffect, useState } from "react";
import mrImg from "../assets/mr.webp";
import mandala from "../assets/mandala.svg";
import iiituLogo from "../assets/ChatGPT Image Aug 27, 2026, 02_08_45 AM.png";
import { useCountdown } from "../hooks/useCountdown";

/* Route-backed links only. The former Sponsors/Team hash links pointed to IDs
   that do not exist in the current home render tree, so they appeared clickable
   but went nowhere from Events, Schedule, and Merch. */
const FOOTER_NAV_LINKS = [
    { label: "Home", href: "/" },
    { label: "Schedule", href: "/schedule" },
    { label: "Events", href: "/events" },
    { label: "Merch", href: "/merch" },
    { label: "Accommodation", href: "/accommodation" },
];

/*
 * Shared footer for the non-home pages (Events, Schedule).
 *
 * This is a straight copy of the home page footer out of
 * HeroSection.jsx - both variants, the mobile "PANEL 5 - FOOTER INFO"
 * block and the desktop merch-layer footer band - so the markup,
 * classes, inline styles, logos and copy are identical to home.
 *
 * Only two things were changed, both because the originals live
 * inside the hero and cannot work outside it:
 *
 *   1. The framer-motion wrappers became plain div/img. Their
 *      animations were driven by the hero's isMerchVertical scroll
 *      state, which does not exist here; without that the elements
 *      would stay stuck at opacity 0.
 *   2. The desktop band was "absolute bottom-0 left-0" inside the
 *      full-screen hero; it is "relative" here so it sits in normal
 *      page flow at the bottom of the page.
 */

/* Same breakpoint as HeroSection's own useIsMobile, so this footer
   switches variants at exactly the same width the home page does. */
function useIsMobile() {
    const [isMobile, setIsMobile] = useState(
        () =>
            typeof window !== "undefined" &&
            window.matchMedia("(max-width: 767px)").matches
    );

    useEffect(() => {
        const mq = window.matchMedia("(max-width: 767px)");
        const handler = (e) => setIsMobile(e.matches);
        setIsMobile(mq.matches);

        mq.addEventListener("change", handler);
        return () => mq.removeEventListener("change", handler);
    }, []);

    return isMobile;
}

/* ── Mobile: the hero's PANEL 1 mandala + countdown ring, stacked
   directly on top of the PANEL 5 footer band so the two connect. The
   ring is rounded-t only, so it reads as sitting on the band. ── */
function FooterMobile({ showCountdown = true }) {
    const COUNTDOWN_UNITS = useCountdown();

    return (
        /* Height comes from the ring + band in normal flow, and nothing is
           clipped: the mandala is absolute, so it overflows upward over
           the page content rather than reserving space for itself. z-20
           puts the footer above page content but below the modals. */
        <div className="relative z-20 w-full">
            {/* Clip box. Bottom-anchored to the footer's bottom edge and
                exactly as tall as the visible arc, so:
                  - everything below the page's last pixel is cut off. That
                    half was never meant to be seen, and because transforms
                    contribute to scrollable overflow it was adding dead
                    scroll height. Worse, the disc is rotating, so its
                    bounding box swelled and shrank continuously and the
                    document height pulsed on its own - the cause of the
                    up/down drift.
                  - the arc ABOVE the band is untouched, which a plain
                    overflow-hidden on the footer wrapper would have killed.
                Height = 58% of 135vw: the disc is shifted down 42%, so
                58% of it sits above the bottom edge. */}
            <div
                className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden select-none"
                style={{ height: "78.3vw" }}
            >
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[42%]">
                    <img
                        src={mandala}
                        alt=""
                        aria-hidden="true"
                        draggable="false"
                        className="animate-rotate-ccw w-[135vw] max-w-none opacity-[0.16]"
                        style={{ animationDuration: "38s" }}
                    />
                </div>
            </div>

            {/* Countdown ring, sitting on the footer band's top edge.
                Hidden when showCountdown is false — the Schedule, Events and
                Merch pages pass that, since a countdown to the fest only makes
                sense on the landing page. The mandala above stays either way:
                it's the footer's backdrop, not part of the clock. */}
            {showCountdown && (
                <div
                    className="relative z-10 flex w-full shrink-0 justify-center"
                    /* vw, not vh. vh changes when the mobile URL bar hides,
                       which resized the footer mid-scroll and drove the
                       up/down drift. vw is unaffected by the toolbar and
                       still scales fluidly. Tuned to match the previous
                       rendered sizes on a typical phone. */
                    style={{ paddingTop: "clamp(28px, 13vw, 56px)" }}
                >
                    <div
                        className="gradient-ring flex flex-col rounded-t-[14px] bg-black/15 shadow-[0_0_8px_7px_rgba(0,0,0,0.45)]"
                        style={{
                            width: "clamp(168px, 45vw, 210px)",
                            /* vw instead of vh - see the note on paddingTop. */
                            minHeight: "clamp(86px, 27vw, 112px)",
                            paddingLeft: "7px",
                            paddingRight: "7px",
                            paddingTop: "15px",
                        }}
                    >
                        <div className="flex min-h-0 flex-1 items-center justify-center rounded-[10px] border border-white/20 bg-black/35 px-1.5 py-2.5 shadow-[0_4px_5px_0_rgba(0,0,0,0.5)]">
                            <div
                                className="flex items-baseline justify-center gap-[1px]"
                                style={{ transform: "translateY(8px)" }}
                            >
                                {COUNTDOWN_UNITS.map((unit, i) => (
                                    <React.Fragment key={unit.label}>
                                        <div
                                            className="flex flex-col items-center"
                                            style={{ minWidth: "clamp(23px, 6.2vw, 32px)" }}
                                        >
                                            <span
                                                className="font-imbue block text-white"
                                                style={{
                                                    fontSize: "clamp(20px, 6.2vw, 30px)",
                                                    lineHeight: 1,
                                                    transform: "scaleY(1.6)",
                                                    transformOrigin: "bottom center",
                                                }}
                                            >
                                                {unit.value}
                                            </span>
                                            <span
                                                className="font-imbue leading-tight text-white/70"
                                                style={{ fontSize: "clamp(9px, 2.5vw, 12px)" }}
                                            >
                                                {unit.label}
                                            </span>
                                        </div>
                                        {i < COUNTDOWN_UNITS.length - 1 && (
                                            <span
                                                className="font-imbue animate-colon-blink block text-white/75"
                                                style={{
                                                    fontSize: "clamp(17px, 5vw, 23px)",
                                                    lineHeight: 1,
                                                    transform: "scaleY(1.55)",
                                                    transformOrigin: "bottom center",
                                                }}
                                            >
                                                :
                                            </span>
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <FooterMobileBand />
        </div>
    );
}

function FooterMobileBand() {
    return (
        <div
            className="hero-m-panel relative z-10 w-full"
            style={{
                background:
                    "linear-gradient(105deg, #5E0000 0%, rgba(94,0,0,0.55) 45%, rgba(54,7,10,0) 100%)",
                paddingTop: "11px",
                /* vw instead of vh - see the note on paddingTop. */
                paddingBottom: "clamp(34px, 11vw, 52px)",
            }}
        >
            {/* Single row: logos · Navigations · Socials · Contacts. */}
            <div className="flex items-start justify-between gap-2">
                <div className="flex shrink-0 flex-row items-center gap-1.5">
                    <img
                        src={mrImg}
                        alt="Mridang"
                        className="h-[48px] w-auto object-contain"
                        style={{ filter: "drop-shadow(2px 0 2px rgba(0,0,0,0.9))" }}
                    />
                    <img
                        src={iiituLogo}
                        alt="IIIT Una"
                        className="h-[41px] w-auto object-contain"
                        style={{ marginLeft: "-12px" }}
                    />
                </div>

                {/* Navigations */}
                <nav
                    aria-label="Footer navigation"
                    className="flex shrink-0 flex-col gap-0.5"
                >
                    <span
                        className="font-serif font-bold text-white"
                        style={{ fontSize: "clamp(9px, 2.4vw, 11px)" }}
                    >
                        Navigations
                    </span>
                    {FOOTER_NAV_LINKS.map((link) => (
                        <a
                            key={link.label}
                            href={link.href}
                            className="font-sans whitespace-nowrap font-light leading-[1.35] text-white/80 transition-colors active:text-white"
                            style={{ fontSize: "clamp(7.5px, 2vw, 10px)" }}
                        >
                            {link.label}
                        </a>
                    ))}
                </nav>

                {/* Socials */}
                <div className="flex shrink-0 flex-col gap-0.5">
                    <span
                        className="font-serif font-bold text-white"
                        style={{ fontSize: "clamp(9px, 2.4vw, 11px)" }}
                    >
                        Socials
                    </span>
                    {[
                        {
                            label: "mridang.iiitu",
                            href: "https://www.instagram.com/mridang_iiitu",
                            icon: (
                                <>
                                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                                </>
                            ),
                        },
                        {
                            label: "mridang.iiitu.ac.in",
                            href: "https://mridang.iiitu.ac.in",
                            icon: (
                                <>
                                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                                    <polyline points="22,6 12,13 2,6"></polyline>
                                </>
                            ),
                        },
                        {
                            label: "mridang@iiitu.ac.in",
                            href: "https://mail.google.com/mail/?view=cm&fs=1&to=mridang%40iiitu.ac.in",
                            icon: (
                                <>
                                    <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                                    <polyline points="3,7 12,13 21,7"></polyline>
                                </>
                            ),
                        },
                        {
                            label: "Mridang IIITU",
                            href: "https://youtube.com/@mridangiiitu?si=O-ijH4ndTtcID6if",
                            icon: (
                                <>
                                    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"></path>
                                    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
                                </>
                            ),
                        },
                    ].map((social) => (
                        <a
                            key={social.label}
                            href={social.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-sans flex min-w-0 items-center gap-1 font-light leading-[1.35] text-white/80 transition-colors active:text-white"
                            style={{ fontSize: "clamp(7.5px, 2vw, 10px)" }}
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="9"
                                height="9"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="shrink-0"
                                aria-hidden="true"
                            >
                                {social.icon}
                            </svg>
                            <span className="whitespace-nowrap">{social.label}</span>
                        </a>
                    ))}
                </div>

                {/* Contacts */}
                <div className="flex shrink-0 flex-col gap-0.5">
                    <span
                        className="font-serif font-bold text-white"
                        style={{ fontSize: "clamp(9px, 2.4vw, 11px)" }}
                    >
                        Contacts
                    </span>
                    <a
                        href="https://mail.google.com/mail/?view=cm&fs=1&to=mridang%40iiitu.ac.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-sans whitespace-nowrap font-light leading-[1.35] text-white/80 transition-colors active:text-white"
                        style={{ fontSize: "clamp(7.5px, 2vw, 10px)" }}
                    >
                        mridang@iiitu.ac.in
                    </a>
                    <a
                        href="https://www.iiitu.ac.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-sans whitespace-nowrap font-light leading-[1.35] text-white/80 transition-colors active:text-white"
                        style={{ fontSize: "clamp(7.5px, 2vw, 10px)" }}
                    >
                        www.iiitu.ac.in
                    </a>
                </div>
            </div>
        </div>
    );
}

/* ── Desktop: copied from the hero's merch-layer footer band ──
   Wrapped so the mandala + clock sit in the same relationship to the
   band as they do on home in its resting (isMerchVertical) state:
   mandala at left 75% / bottom 3vh behind the band (z-5 vs z-38), and
   the clock at left 75% / bottom 2vh in front of it (z-40). The
   band's own paddingRight of 28vw is what reserves the space. */
function FooterDesktop() {
    const COUNTDOWN_UNITS = useCountdown();

    /* The wrapper is only as tall as the band itself, and does NOT clip.
       The mandala and the clock are absolutely positioned, so they take
       no layout space and simply overflow upward over the page content -
       exactly how the hero does it. Reserving height for the disc
       instead just opened a dead gap above the footer.

       z-20 lifts the whole footer above the page content (Events.css and
       Schedule.css top out at z-index 10-11) while staying far below the
       event modal (9999) and the auth modal (10000), which must still
       cover the footer. Horizontal overflow is absorbed by the
       overflow-x: hidden already on body, so no sideways scrollbar. */
    return (
        <div className="relative z-20 w-full" style={{ height: "22vh" }}>
            {/* Clip box - same purpose as the mobile one: cut the disc off
                at the footer's bottom edge so it stops extending (and,
                because it rotates, continuously changing) the page's
                scrollable height, while leaving the arc above intact.
                Height = 3vh + half the disc, mirroring the image's own
                clamp(500px, 65vw, 900px) halved. */}
            <div
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] overflow-hidden select-none"
                style={{ height: "calc(3vh + clamp(250px, 32.5vw, 450px))" }}
            >
                <div
                    className="absolute w-[33vh] pointer-events-none select-none flex justify-center"
                    style={{ left: "75%", bottom: "3vh" }}
                >
                    <div
                        className="absolute bottom-0 flex justify-center items-center pointer-events-none"
                        style={{ transform: "translateY(50%)" }}
                    >
                        <img
                            src={mandala}
                            alt=""
                            aria-hidden="true"
                            draggable="false"
                            className="w-[65vw] max-w-[900px] min-w-[500px] h-auto opacity-30 animate-rotate-ccw shrink-0"
                            style={{ animationDuration: "35s" }}
                        />
                    </div>
                </div>
            </div>

            {/* ── Countdown Clock ── */}
            <div className="absolute z-[40]" style={{ left: "75%", bottom: "2vh" }}>
                <div className="flex flex-col items-center">
                    <div
                        className="gradient-ring flex flex-col items-center justify-center rounded-[2.04vh] bg-black/10 shadow-[0_0_8px_7px_rgba(0,0,0,0.5)] z-10 overflow-hidden relative"
                        /* Kept at scale 1 (the hero's smallest state) rather
                           than the 1.25 it uses elsewhere - dropping the
                           scale is what makes this read small.

                           Height is 18vh rather than the smallest state's
                           15.6vh because MRIDANG IN has to fit. The interior
                           is height less 2x1.8vh padding, and the contents
                           are a fixed 10.8vh digit box plus the title's
                           ~2.6vh and its 1vh margin = 14.4vh. So 18vh is the
                           exact minimum: 18 - 3.6 = 14.4. At 15.6vh the
                           interior is only 12vh and the title gets clipped by
                           overflow-hidden, which is why the hero hides it in
                           that state.

                           Renders 18vh tall, against 22.5vh for the earlier
                           18vh-at-scale-1.25 version. */
                        style={{
                            width: "33vh",
                            padding: "1.8vh",
                            height: "18vh",
                        }}
                    >
                        {/* ── "MRIDANG IN" Title ── */}
                        <div
                            className="w-full flex justify-center overflow-hidden"
                            style={{ marginBottom: "1vh" }}
                        >
                            <span
                                className="font-serif text-white tracking-[0.3em] uppercase font-semibold flex gap-6"
                                style={{ fontSize: "2.2vh", marginLeft: "0.4em" }}
                            >
                                <span>MRIDANG</span>
                                <span>IN</span>
                            </span>
                        </div>

                        {/* The hero applies translateY(-4.5vh) to the digit
                            box, but that is one keyframe of an animation where
                            the ring's height and scale are also moving. Frozen
                            as a static copy it would drive the digits straight
                            into the title above, so it is left off. */}
                        <div
                            className="flex items-center justify-center w-full h-[10.8vh] border border-white/20 rounded-[1.53vh] bg-black/30 shadow-[0_4px_5px_0_rgba(0,0,0,0.5)] select-none shrink-0"
                        >
                            <div className="flex items-baseline justify-center gap-x-[0.4vh]">
                                {COUNTDOWN_UNITS.map((unit, i) => (
                                    <React.Fragment key={unit.label}>
                                        <div className="flex flex-col items-center min-w-[4.9vh]">
                                            <span className="font-imbue text-[6.6vh] leading-[1.1] text-white">
                                                {unit.value}
                                            </span>
                                            <span className="font-imbue text-[2vh] leading-[1.2] text-white/70">
                                                {unit.label}
                                            </span>
                                        </div>
                                        {i < COUNTDOWN_UNITS.length - 1 && (
                                            <span className="font-imbue text-[6.6vh] leading-[1.1] text-white/75 animate-colon-blink">
                                                :
                                            </span>
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <FooterDesktopBand />
        </div>
    );
}

function FooterDesktopBand() {
    return (
        <div className="absolute bottom-0 left-0 w-full h-[22vh] z-[38] bg-gradient-to-r from-[#5E0000] to-[#36070A]/0 pointer-events-auto flex items-center overflow-hidden">
            {/* Mridang Logo - comes early */}
            <div 
                className="absolute left-[10vw] bottom-[6vh] z-10 flex items-center shrink-0 select-none"
            >
                <img
                    src={mrImg}
                    alt="Mridang"
                    className="h-[9vh] lg:h-[15vh] w-auto object-contain z-10 relative"
                    style={{
                        filter:
                            "drop-shadow(2px 0 2px rgba(0,0,0,0.9)) drop-shadow(4px 0 4px rgba(0,0,0,0.7))",
                    }}
                />
                <img
                    src={iiituLogo}
                    alt="IIIT Una"
                    className="h-[7.5vh] lg:h-[12.5vh] w-auto object-contain -ml-[4vw] lg:-ml-[4.8vw] z-0"
                    style={{ transform: 'translateX(-1vw)' }}
                />
            </div>
            
            {/* Note: On homepage (HeroSection.jsx), ChatGPT logo is animated separately */}

            {/* Content Wrapper - Text Centred in middle space */}
            <div
                className="w-full flex items-center justify-center h-full"
                style={{
                    paddingLeft: "clamp(160px, 20vw, 240px)",
                    paddingRight: "clamp(200px, 27vw, 320px)",
                }}
            >
                {/* Info columns centred */}
                <div className="flex items-start justify-center gap-[clamp(16px,3vw,44px)] lg:gap-[clamp(24px,4vw,60px)]">
                    {/* Column A: IIIT Una Info */}
                    <div className="flex flex-col shrink-0 text-left">
                        <div
                            className="flex flex-col text-white font-serif leading-[1.3]"
                            style={{ fontSize: "clamp(10px, 1.2vw, 14px)" }}
                        >
                            <span className="font-bold">
                                Indian Institute of<br />
                                Information Technology Una<br />
                                Himachal Pradesh 177209
                            </span>
                            <span className="font-bold mt-[1vh]">Contacts</span>
                            <div
                                className="flex flex-col text-white/80 font-sans font-light gap-[0.2vh]"
                                style={{ fontSize: "clamp(9px, 1.05vw, 13px)" }}
                            >
                                <a
                                    href="https://mail.google.com/mail/?view=cm&fs=1&to=mridang%40iiitu.ac.in"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-white transition-colors"
                                >
                                    mridang@iiitu.ac.in
                                </a>
                                <a
                                    href="https://www.iiitu.ac.in"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-white transition-colors"
                                >
                                    www.iiitu.ac.in
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* Column B: Navigations */}
                    <div className="flex flex-col gap-[0.6vh] shrink-0 text-left">
                        <span
                            className="font-serif font-bold text-white mb-[0.2vh]"
                            style={{ fontSize: "clamp(11px, 1.3vw, 15px)" }}
                        >
                            Navigations
                        </span>
                        {FOOTER_NAV_LINKS.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                className="text-white/80 font-sans font-light hover:text-white transition-colors"
                                style={{ fontSize: "clamp(9px, 1.05vw, 13px)" }}
                            >
                                {link.label}
                            </a>
                        ))}
                    </div>

                    {/* Column C: Socials */}
                    <div className="flex flex-col gap-[0.8vh] shrink-0 text-left">
                        <span
                            className="font-serif font-bold text-white mb-[0.2vh]"
                            style={{ fontSize: "clamp(11px, 1.3vw, 15px)" }}
                        >
                            Socials
                        </span>

                        {/* Instagram */}
                        <a
                            href="https://www.instagram.com/mridang_iiitu"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-white/80 font-sans font-light hover:text-white transition-colors"
                            style={{ fontSize: "clamp(9px, 1.05vw, 13px)" }}
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="shrink-0"
                            >
                                <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                            </svg>
                            mridang_iiitu
                        </a>

                        {/* Gmail */}
                        <a
                            href="https://mail.google.com/mail/?view=cm&fs=1&to=mridang%40iiitu.ac.in"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-white/80 font-sans font-light hover:text-white transition-colors"
                            style={{ fontSize: "clamp(9px, 1.05vw, 13px)" }}
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="shrink-0"
                                aria-hidden="true"
                            >
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                                <polyline points="22,6 12,13 2,6"></polyline>
                            </svg>
                            mridang@iiitu.ac.in
                        </a>

                        {/* YouTube */}
                        <a
                            href="https://youtube.com/@mridangiiitu?si=O-ijH4ndTtcID6if"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-white/80 font-sans font-light hover:text-white transition-colors"
                            style={{ fontSize: "clamp(9px, 1.05vw, 13px)" }}
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="shrink-0"
                                aria-hidden="true"
                            >
                                <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"></path>
                                <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
                            </svg>
                            Mridang IIITU
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * @param {object}  props
 * @param {boolean} [props.showCountdown=true]
 *   Mobile only. Set false to drop the countdown ring — used by Schedule, Events
 *   and Merch, where a countdown to the fest isn't relevant. Defaults to true so
 *   the homepage keeps it without passing anything.
 *
 *   Desktop is unaffected: its clock is part of the band's own layout, which
 *   reserves horizontal space for it, so removing it there would leave a gap.
 */
export default function Footer({ showCountdown = true }) {
    const isMobile = useIsMobile();

    /* Sits in normal flow at the end of the page - it scrolls in like any
       other footer and never covers the cards or the schedule.

       z-20 is still needed: the mandala's upper arc overflows above the
       band, and this lifts it over the page content (Events.css and
       Schedule.css top out at z-index 11) while staying well below the
       event modal (9999) and the auth modal (10000). Nothing here clips,
       so the arc stays visible. */
    return isMobile ? <FooterMobile showCountdown={showCountdown} /> : <FooterDesktop />;
}
