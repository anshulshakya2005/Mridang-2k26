import React, { useEffect, useState, useRef, useCallback, useId } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useScroll, useMotionValueEvent, AnimatePresence } from "framer-motion";
import radioImg from "../assets/Radio.webp";
import radioControl from "../assets/radio-control.webp";
import mandala from "../assets/mandala.svg";
import mrImg from "../assets/mr.webp";
import titleImg from "../assets/titles.svg";
import jacketImg from "../assets/jacket.png";
import jacket2Img from "../assets/jacket2.png";
import bandanaImg from "../assets/bandana.png";
import bandana2Img from "../assets/bandana2.png";
import iiituLogo from "../assets/ChatGPT Image Aug 27, 2026, 02_08_45 AM.png";
/* Event photos for the carousel. Extensions are mixed (.jpeg/.jpg) and Skit.jpg
   is capitalised — these match the files on disk exactly, which matters because
   Vite resolves imports case-sensitively on Linux CI even though Windows and
   macOS let a wrong case slide. */
import dancerDenImg from "../assets/dancer_den.webp";
import fashionShowImg from "../assets/fashion_show.webp";
import kaviSammelanImg from "../assets/kavi_sammelan.webp";
import qawwaliImg from "../assets/qawwali.webp";
import rapShowcaseImg from "../assets/rap_showcase.webp";
import skitImg from "../assets/Skit.webp";
import starNightImg from "../assets/star_night.webp";
import flashMobImg from "../assets/flash_mob.webp";
import battleOfBandsImg from "../assets/battle_of_bands.webp";
import artExhibitionImg from "../assets/art_exhibition.webp";
import djNightImg from "../assets/DJ_night.webp";

/* About-section collage. The filenames encode their slot: "behind"/"front" is
   the layer, and top/second/third/bottom is the vertical order within it.

   Filenames contain spaces, which is legal in a Vite import specifier — the
   string is a path, not an identifier. Left as-is to match the files on disk
   exactly rather than renaming them. */
import behindTopImg from "../assets/behind top.webp";
import behindSecondImg from "../assets/behind second.webp";
import behindThirdImg from "../assets/behind third.webp";
import behindBottomImg from "../assets/behind bottom.webp";
import frontTopImg from "../assets/front top.webp";
import frontSecondImg from "../assets/front second.webp";
import frontThirdImg from "../assets/front third.webp";
import frontBottomImg from "../assets/front bottom.webp";
import { Button } from "./ui/Button";
import { useCountdown } from "../hooks/useCountdown";
import { isScrollLocked } from "../hooks/useScrollLock";
import CampusAmbassadorPopup from "./CampusAmbassadorPopup";

/* Shared by the mobile and desktop footer variants rendered inside the home
   hero, so their navigation remains identical. */
const FOOTER_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Schedule", href: "/schedule" },
  { label: "Events", href: "/events" },
  { label: "Merch", href: "/merch" },
  { label: "Accommodation", href: "/accommodation" },
];

/* ── Mobile detection hook ── */
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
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

/* ── StretchedText ─────────────────────────
   Dorsa display type that fills its container's width exactly.

   The glyph ink box is measured with getBBox() (re-measured once the webfont
   resolves) and then becomes the viewBox. With preserveAspectRatio="none" the
   wrapper's aspect-ratio is the only thing driving the stretch, so the layout
   box always equals what you actually see.

   That matters on mobile: the old markup sized the SVG with `height: 28vw` and
   then stretched it with `transform: scaleY(1.5) scaleX(2.1)`. Transforms don't
   feed back into layout, so the box stayed small while the glyphs overflowed
   past the viewport — which is where most of the phantom whitespace came from.

   stretch — how much taller the letters render vs. their natural ratio.
   layer   — which passes to paint:
               "full"    both the solid fill and the outline stroke (default)
               "fill"    solid fill only
               "outline" outline stroke only, marked decorative
             Splitting them lets another element be stacked BETWEEN the two
             passes, so the outline draws over it while the fill stays behind
             — that's how the radio is woven into the wordmark.
   strokeWidth — in viewBox units. The viewBox is ~200 units tall and gets
             squashed to a phone-width box, so 1 unit renders hairline-thin.
             The outline layer needs a heavier value to read at all.
   fillOpacity — below 1 the glyphs become translucent bands, so anything
             stacked UNDER them shows through. That translucency (not the
             stacking order alone) is what makes the radio read as embedded
             in the letters.
   ───────────────────────────────────────── */
function StretchedText({
  text,
  stretch = 1.4,
  tone = "gradient",
  outline = true,
  fallbackRatio = 3,
  layer = "full",
  strokeWidth = 1,
  fillOpacity = 1,
  className = "",
  style,
}) {
  const gradientId = `stretched-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const textRef = useRef(null);
  const [box, setBox] = useState(null);
  const FONT_SIZE = 200;

  useEffect(() => {
    let frame = 0;
    let cancelled = false;

    const measure = () => {
      const node = textRef.current;
      if (!node || cancelled) return;
      try {
        const { x, y, width, height } = node.getBBox();
        if (width > 0 && height > 0) setBox({ x, y, width, height });
      } catch {
        /* getBBox throws while the node isn't rendered — the fonts.ready pass retries */
      }
    };

    frame = requestAnimationFrame(measure);
    document.fonts?.ready?.then(() => {
      if (!cancelled) frame = requestAnimationFrame(measure);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [text]);

  const viewBox = box
    ? `${box.x} ${box.y} ${box.width} ${box.height}`
    : `0 0 ${FONT_SIZE * fallbackRatio} ${FONT_SIZE}`;
  const aspectRatio = (box ? box.width / box.height : fallbackRatio) / stretch;
  const paint = tone === "white" ? "#FFFFFF" : `url(#${gradientId})`;

  return (
    <div
      className={`w-full ${className}`}
      style={{
        aspectRatio: `${aspectRatio}`,
        opacity: box ? 1 : 0,
        transition: "opacity 450ms ease-out",
        ...style,
      }}
    >
      <svg
        /* The outline pass is a duplicate of text already announced by the
           fill pass, so it's hidden from assistive tech to avoid reading the
           wordmark twice. */
        {...(layer === "outline"
          ? { "aria-hidden": true, focusable: "false" }
          : { role: "img", "aria-label": text })}
        className="block h-full w-full select-none"
        viewBox={viewBox}
        preserveAspectRatio="none"
        style={{ overflow: "visible" }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FFFFFF" />
            <stop offset="40%" stopColor="#FFB6B6" />
            <stop offset="85%" stopColor="#320708" />
          </linearGradient>
        </defs>
        {/* The measured node must always render — getBBox() drives the viewBox
            — so on an outline-only layer it stays present but unpainted. */}
        <text
          ref={textRef}
          x="0"
          y="0"
          fontFamily="'Dorsa', sans-serif"
          fontSize={FONT_SIZE}
          fill={layer === "outline" ? "none" : paint}
          fillOpacity={layer === "outline" ? undefined : fillOpacity}
        >
          {text}
        </text>
        {outline && layer !== "fill" && (
          <text
            x="0"
            y="0"
            fontFamily="'Dorsa', sans-serif"
            fontSize={FONT_SIZE}
            fill="none"
            stroke={paint}
            strokeWidth={strokeWidth}
            /* preserveAspectRatio="none" squashes the horizontal axis hard, so
               a uniform stroke would render as thin verticals and thick
               horizontals. Disabling non-scaling here is intentional: the
               stroke distorts with the glyphs, matching the fill exactly. */
            vectorEffect="none"
          >
            {text}
          </text>
        )}
      </svg>
    </div>
  );
}

/* ── Mobile Hero Section ──
   Flat document flow (no scroll-jacking) split into five poster-style panels.
   Every type size is clamped so the layout holds from 320px up to 767px. */
function HeroSectionMobile() {
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [merchIndex, setMerchIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const COUNTDOWN_UNITS = useCountdown();
  /* Client-side navigation. Button also accepts an `href`, but that renders an
     <a> and triggers a full document reload, discarding the SPA state and
     re-downloading the bundle. */
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, []);

  const nextSlide = useCallback(() => {
    setCarouselIndex((p) => (p + 1) % STAR_NIGHT_IMAGES.length);
  }, []);
  const prevSlide = useCallback(() => {
    setCarouselIndex((p) => (p - 1 + STAR_NIGHT_IMAGES.length) % STAR_NIGHT_IMAGES.length);
  }, []);

  /* Bumped by a tap, a swipe or a dot — never by the auto-advance. It's a
     dependency of the autoplay effect below, so any manual step restarts the
     timer and gets a full dwell. */
  const [manualStep, setManualStep] = useState(0);

  const goNext = useCallback(() => {
    setManualStep((n) => n + 1);
    nextSlide();
  }, [nextSlide]);

  const goPrev = useCallback(() => {
    setManualStep((n) => n + 1);
    prevSlide();
  }, [prevSlide]);

  const goTo = useCallback((i) => {
    setManualStep((n) => n + 1);
    setCarouselIndex(i);
  }, []);

  /* Swipe: commit on a 56px throw or a fast flick */
  const handleDragEnd = useCallback(
    (_event, info) => {
      if (info.offset.x < -56 || info.velocity.x < -420) goNext();
      else if (info.offset.x > 56 || info.velocity.x > 420) goPrev();
    },
    [goNext, goPrev]
  );

  /* Auto-advance. Keyed on manualStep rather than carouselIndex: both restart
     the timer after a manual step, but carouselIndex also changes on every
     automatic tick, which restarted the interval from inside its own callback.
     manualStep only moves on real input, so the 6.5s cadence stays honest. */
  useEffect(() => {
    const id = setInterval(nextSlide, 6500);
    return () => clearInterval(id);
  }, [manualStep, nextSlide]);

  /* Decode the next and previous frames before the user reaches the carousel or
     taps an arrow. The active image still renders normally; these two lightweight
     Image objects only warm the browser cache and avoid a decode hitch. */
  useEffect(() => {
    const count = STAR_NIGHT_SLIDES.length;
    const neighbours = [
      STAR_NIGHT_SLIDES[(carouselIndex + 1) % count].src,
      STAR_NIGHT_SLIDES[(carouselIndex - 1 + count) % count].src,
    ];

    neighbours.forEach((src) => {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
    });
  }, [carouselIndex]);

  const bodyText = { fontSize: "clamp(14px, 3.9vw, 17px)" };
  const smallText = { fontSize: "clamp(13px, 3.6vw, 16px)" };

  return (
    <section id="hero" className="relative w-full overflow-hidden">

      {/* ══════════ PANEL 1 — TITLE + COUNTDOWN ══════════
          Vertical rhythm is a flex column, anchored from the BOTTOM up:

            spacer(flex-1, elastic)  ← all slack collects here
            wordmark   (shrink-0, content height)
            gap        (fixed 9vh)
            countdown  (shrink-0, content height, on the floor)

          Only the top spacer flexes. Everything from the wordmark down is
          fixed, so the title's bottom edge sits at a constant distance from
          the clock and any extra title height extends upward. No vh margins,
          which cancel against flex-1 siblings. */}
      <div className="hero-m-panel hero-m-hero-bottom hero-m-screen relative flex w-full flex-col overflow-hidden pt-[104px]">
        
        {/* Mobile Header with Purely You Logo */}
        <div className="absolute top-10 left-15 z-30">
          <a
            href="https://www.bepurelyyou.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-transform duration-200 hover:scale-105 active:scale-95"
          >
            <img
              src={titleImg}
              alt="Titles"
              className="h-5 w-auto object-contain"
              draggable="false"
            />
          </a>
        </div>

        <CampusAmbassadorPopup mobile />
        {/* Mandala — anchored bottom-centre, half of it below the fold */}
        <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[42%] select-none">
          <img
            src={mandala}
            alt=""
            aria-hidden="true"
            draggable="false"
            className="animate-rotate-ccw w-[135vw] max-w-none opacity-[0.16]"
            /* maxWidth inline for the same reason as the clock mandala: the
               unlayered `img { max-width: 100% }` mobile guard in index.css
               outranks Tailwind's layered max-w-none, which was silently
               clamping this to its container instead of the 135vw asked for. */
            style={{ maxWidth: "none", animationDuration: "38s" }}
          />
        </div>

        {/* The ONLY elastic space in this column. Everything below the wordmark
            is fixed, so all slack — and any change in the wordmark's height —
            is absorbed up here. That's what makes the title grow upward off a
            fixed baseline instead of shifting the whole group.

            (A vh margin was tried and can't work: the countdown was flex-1, so
            it handed back exactly what the margin took and the two cancelled.) */}
        <div className="min-h-0 flex-1 shrink" aria-hidden="true" />

        {/* Wordmark + kickers — one group, so the title and both labels move
            together.

            NOTE: no z-index here on purpose. A z-index would make this a
            stacking context and trap the outline layer's z-[25] inside it,
            so the radio (z-20, a sibling of this group) could never sit
            between the wordmark's two layers. The children carry their own
            z-values instead. */}
        <div
          className={`relative w-full shrink-0 ${mounted ? "animate-slide-up" : "opacity-0"}`}
          style={{ animationFillMode: "both" }}
        >
          {/* Wordmark stack, mirroring desktop — three interleaved layers,
              bottom to top:
                z-10  MRIDANG fill (opaque)
                z-20  radio + control knob
                z-25  MRIDANG outline strokes
              The outline drawing across the radio while the fill stays behind
              it is what gives the woven-into-the-type look.

              The gutter padding lives on the OUTER div and the stack box has
              none, so the outline copy can use a plain `inset-0` to register
              exactly over the fill copy. (It previously combined the parent's
              px-[5vw] with its own left/right-[5vw] offsets, which shifted and
              resized the second copy — that misregistration is what read as
              MRIDANG appearing two or three times.) */}
          <div className="w-full px-[5vw]">
            <div className="relative w-full">
              {/* stretch only affects height: the box is always 100% wide, and
                  a higher stretch shrinks the aspect-ratio, so the glyphs grow
                  taller without gaining any width.

                  The extra height is added off the BOTTOM edge: the only
                  elastic space in this column is the spacer above, so the box
                  grows into that and the baseline stays put. */}
              <div className="relative z-10">
                <StretchedText text="MRIDANG" stretch={2.2} fallbackRatio={3.1} layer="fill" />
              </div>

              {/* Radio — sits between the two type layers, hugging the RIGHT
                  edge and vertically centred on the wordmark, so the letters
                  cross its middle exactly as they do on desktop.

                  top is a plain percentage, not top:50% + translateY(-50%):
                  .animate-float animates `transform`, so any transform set
                  here would be overwritten by the keyframes. 10% centres it
                  because the radio renders ~80% of the box height at this
                  width.

                  The knob is a child, so its 67%/45% offsets resolve against
                  the radio image's own box. */}
              <div
                className={`animate-float pointer-events-none absolute z-[20] select-none ${mounted ? "animate-slide-up" : "opacity-0"}`}
                style={{
                  width: "68%",
                  right: "-20%",
                  top: "3%",
                  animationDelay: "160ms",
                  animationFillMode: "both",
                }}
              >
                <img src={radioImg} alt="" aria-hidden="true" draggable="false" className="w-full opacity-95" />
                <img
                  src={radioControl}
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                  className="animate-rotate-cw absolute opacity-95"
                  style={{ top: "67%", left: "45%", width: "16%", animationDuration: "11s" }}
                />
              </div>

              {/* Outline copy, drawn OVER the radio — this is the layer that
                  produces the woven effect. strokeWidth is 1 viewBox unit to
                  match desktop's hairline stroke. */}
              <div className="pointer-events-none absolute inset-0 z-[25]">
                <StretchedText
                  text="MRIDANG"
                  stretch={2.2}
                  fallbackRatio={3.1}
                  layer="outline"
                  strokeWidth={1}
                />
              </div>
            </div>
          </div>
          <div className="relative z-[25] mt-2 flex items-baseline justify-between gap-3">
            <span
              className="font-dorsa leading-[0.8] tracking-[0.04em] text-white/75"
              style={{ fontSize: "clamp(26px, 8.5vw, 40px)" }}
            >
              IIITU PRESENTS
            </span>
            <span
              className="font-dorsa leading-[0.8] tracking-[0.04em] text-white/75"
              style={{ fontSize: "clamp(26px, 8.5vw, 40px)" }}
            >
              INCOMING
            </span>
          </div>
        </div>

        {/* Fixed gap between the wordmark and the clock. Deliberately NOT
            elastic: this is the distance that pins the wordmark's bottom edge,
            so raising `stretch` on the title extends it upward only.

            Shrinking this value is also how the whole wordmark group moves
            DOWN — the elastic spacer above simply takes up the difference. */}
        <div className="h-[3vh] shrink-0" aria-hidden="true" />

        {/* Countdown — compact box, horizontally centred, sitting on the panel
            floor so "Scroll to Explore" touches the bottom of the screen.
            shrink-0 keeps it at content height; the spacers above absorb all
            the slack. Digits are fixed-size. */}
        <div
          className={`relative z-10 flex w-full shrink-0 justify-center ${mounted ? "animate-slide-up" : "opacity-0"}`}
          style={{ animationDelay: "220ms", animationFillMode: "both" }}
        >
          {/* Mandala behind the clock — mirrors the desktop hero, which also
              puts a slow clockwise mandala behind the countdown. Rotation is
              CW here while the panel's bottom mandala is CCW, so the two read
              as separate layers rather than one moving mass.

              Centred on the ring with a top/left 50% + negative translate,
              which centres it regardless of its own size. It's wider than the
              ring on purpose so the pattern reads around the clock's edges.

              Sits BELOW the ring: this wrapper is the stacking context (z-10),
              the mandala is z-0 inside it, and the ring carries an explicit
              relative z-10 so its translucent bg-black/15 and shadow always
              paint over the pattern.

              overflow-hidden on the panel clips whatever extends past the
              screen edge, so no horizontal scroll is introduced.

              opacity matches desktop's 0.3 rather than the 0.16 used by this
              panel's bottom mandala. It needs the extra strength because the
              ring's bg-black/15 and the inner box's bg-black/35 sit on top of
              the middle of the pattern, so only the outer band around the
              clock is actually visible — at a lower opacity that band reads as
              nothing at all.

              The width is well past the ring's clamp(168px, 45vw, 210px) so
              that visible band is wide enough to register as a mandala. */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 -translate-x-1/2 -translate-y-1/2 select-none"
            aria-hidden="true"
          >
            <img
              src={mandala}
              alt=""
              aria-hidden="true"
              draggable="false"
              className="animate-rotate-cw h-auto max-w-none opacity-30"
              /* maxWidth is set INLINE, not left to the max-w-none class. The
                 mobile overflow guard in index.css declares a bare
                 `img { max-width: 100% }` inside a media query, and that rule
                 is UNLAYERED while Tailwind's utilities live in @layer
                 utilities — unlayered CSS beats layered CSS regardless of
                 specificity, so max-w-none loses and the mandala gets clamped
                 to its container. An inline style outranks both. */
              style={{
                width: "clamp(300px, 88vw, 420px)",
                maxWidth: "none",
                animationDuration: "30s",
              }}
            />
          </div>

          {/* Outer ring — shorter box, with the inner digit box (flex-1) taking
              all the height the label doesn't use. Lowering min-height now
              shrinks the ring and the inner box together, keeping the label
              hard against the bottom edge instead of opening a gap.

              The 7px padding is what reads as a "double boundary": it's the
              visible gap between this gradient ring and the inner bordered
              box, so the two edges register as separate frames rather than one
              thick one. */}
          <div
            className="gradient-ring relative z-10 flex flex-col rounded-t-[14px] bg-black/15 shadow-[0_0_8px_7px_rgba(0,0,0,0.45)]"
            style={{
              width: "clamp(168px, 45vw, 210px)",
              minHeight: "clamp(86px, 12.5vh, 112px)",
              /* Top padding is larger than the 7px sides on purpose: the extra
                 offset pushes the inner box down within the shorter ring, so
                 the double-boundary gap reads wider at the top. */
              paddingLeft: "7px",
              paddingRight: "7px",
              paddingTop: "15px",
            }}
          >
            {/* Inner box grows to fill whatever the outer ring leaves after the
                label — flex-1 rather than a fixed height, so the two always add
                up exactly and no dead strip can open below the text. */}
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
                      {/* Digits are stretched vertically with scaleY, not a
                          bigger font-size. The transform is deliberate: it
                          paints taller glyphs while contributing nothing to
                          layout, so the inner box keeps its exact height and
                          width (font-size would have grown both).

                          Origin is bottom centre so the glyphs extend upward
                          into the empty space and their baseline stays put —
                          scaling from the centre would drive them down into
                          the unit label. `block` is required; transforms don't
                          apply to inline elements. */}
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
                      /* Colons take the same scaleY and the same bottom origin,
                         so they stay aligned with the digits' baseline. */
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
            {/* Label is the last thing in the ring. No mt-auto — the inner box
                above is flex-1 and already absorbs all the slack, so this sits
                directly under it. Bottom padding is small and matched to the
                7px side inset, which brings the text down near the ring's
                bottom edge (and so near the bottom of the screen). */}
            <p
              className="font-dorsa shrink-0 text-center uppercase tracking-[0.12em] text-white/60"
              style={{
                fontSize: "clamp(11px, 3.2vw, 14px)",
                paddingTop: "6px",
                paddingBottom: "7px",
              }}
            >
              Scroll to Explore
            </p>
          </div>
        </div>
      </div>

      {/* ══════════ PANEL 2 — ABOUT ══════════
          Sized to one viewport so the heading, copy, buttons and collage all
          land on a single screen. It's a flex column: everything above the
          collage is shrink-0 at content height, and the collage takes whatever
          height is left over. */}
      <div className="hero-m-panel hero-m-screen relative flex w-full flex-col overflow-hidden pb-[3vh] pt-[3vh]">
        <div className="pointer-events-none absolute inset-x-0 bottom-[-25%] flex justify-center overflow-hidden opacity-[0.07]">
          <img
            src={mandala}
            alt=""
            aria-hidden="true"
            draggable="false"
            className="animate-rotate-cw w-[130vw] max-w-none"
            /* maxWidth inline — the unlayered mobile `img { max-width: 100% }`
               guard would otherwise clamp this below the 130vw asked for. */
            style={{ maxWidth: "none", animationDuration: "45s" }}
          />
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {/* Narrower than the panel and inset from the left, roughly where the
              removed logo used to sit. marginRight pulls it back off the right
              gutter — that's what shifts it left without changing its width. */}
          {/* 62% wide rather than 70%: StretchedText scales its glyphs to fill
              whatever width it gets, so narrowing the box is also what makes
              this heading shorter and frees vertical room for the full copy
              below.

              Now LEFT-aligned: justify-start plus an auto right margin parks
              the box against the panel's left edge, and .hero-m-panel's
              clamp(20px, 6vw, 32px) gutter is the padding that keeps it off
              the screen edge. Width is unchanged, so the glyphs keep their
              size — only the position moves. */}
          <div className="flex shrink-0 items-end justify-start">
            <StretchedText
              text="INCOMING"
              stretch={1.3}
              fallbackRatio={3.2}
              tone="white"
              outline={false}
              className="min-w-0"
              style={{ width: "62%", marginRight: "auto" }}
            />
          </div>
          {/* Full copy is preserved — the fit comes from a smaller type size and
              tighter leading, not from cutting words. 12.5px is the floor at
              which this stays comfortably legible on a phone. */}
          <p
            className="font-sans mt-4 shrink-0 font-medium text-white/85"
            style={{ fontSize: "clamp(12.5px, 3.3vw, 15px)", lineHeight: 1.6 }}
          >
            Mridang is a tradition with attitude problems. Music that hits, dance that goes
            hard, art that speaks, fashion that serves, stories that stick, and a whole lot of
            people bringing their own flavor to the mix. Mridang takes everything we love about
            our roots and gives it a fresh spin.
            {/* The tagline is a block-level span inside the same <p> rather than
                a second <p>: it stays part of one paragraph for screen readers,
                while `block` puts it on its own line of its own.

                No whitespace-nowrap here, unlike desktop. At the 12.5px floor
                this line needs roughly 290px, and a 320px phone only offers ~280
                inside the panel gutters — forcing one line would overflow the
                panel and reintroduce the horizontal scroll this layout has been
                fixed for twice. It wraps to two lines on the narrowest phones
                and sits on one from about 360px up. */}
            <span className="mt-2 block font-bold text-white">
              Old roots. New energy. Same soul. That&rsquo;s Mridang.
            </span>
          </p>
          {/* hero-m-about-cta scales these two down. The size lives in CSS
              rather than as inline styles because .btn-register / .btn-explore
              set width, height and font-size as fixed px in index.css —
              utilities on the element would lose to those rules.

              The gap above is viewport-relative and deliberately large: the
              collage below is flex-1 with ~450px of slack on a typical phone,
              so it silently absorbs small changes here. A 12px bump was
              applied but invisible for exactly that reason. */}
          <div
            className="hero-m-about-cta flex shrink-0 items-center gap-3"
            style={{ marginTop: "clamp(36px, 8vh, 30px)" }}
          >
            <Button variant="explore" onClick={() => navigate("/schedule")}>EXPLORE</Button>
            <Button variant="register" onClick={() => navigate("/events")}>REGISTER</Button>
          </div>

          {/* ── Photo collage ──
              Same eight images and the same percentage positions as the desktop
              About layer, so the composition is identical rather than
              re-invented.

              Height comes from flex-1 (the space the content above leaves)
              instead of an aspect ratio. The earlier aspect-[1/2.2] made this
              ~730px tall on a 330px-wide panel — taller than most phone
              screens by itself, which is why nothing fit.

              The tiles are positioned in percentages, so they scale down with
              the container automatically. The trade-off is that the collage's
              proportions now follow the leftover space rather than matching
              desktop's 50vw x 100vh ratio exactly; fitting one screen and
              matching that ratio are mutually exclusive here.

              grayscale with no hover counterpart: hover states stick on touch
              devices, so an image would stay coloured after a tap. */}
          {/* w-full is dropped on purpose — hero-m-collage cancels the panel's
              right gutter with a negative margin so the tiles bleed to the
              screen edge, and that only works if the width is auto. */}
          <div className="hero-m-collage relative mt-4 min-h-0 flex-1 overflow-hidden">
            {COLLAGE_TILES.map((tile, i) => (
              <div
                key={i}
                className="absolute overflow-hidden"
                style={{
                  top: tile.top,
                  left: tile.left,
                  right: tile.right,
                  width: tile.width,
                  height: tile.height,
                }}
              >
                <img
                  src={tile.src}
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover grayscale"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════ PANEL 3 — OUR EVENTS / STAR NIGHT ══════════
          Mobile order is OUR EVENTS (left) → carousel → dots → STAR-NIGHT
          (centred) → copy → CTA.

          The centred STAR-NIGHT under the carousel mirrors desktop, which also
          puts the carousel first with the title beneath it. OUR EVENTS takes
          the top slot STAR-NIGHT used to hold, so the panel is still named
          before its content.

          Desktop is a separate render tree, so none of this reaches it. */}
      <div className="hero-m-panel relative w-full pb-[7vh] pt-[11vh]">
        {/* OUR EVENTS names the panel above its content, matching the other
            mobile panels. STAR-NIGHT used to sit here; it has moved BELOW the
            carousel and is centred there, mirroring desktop, which puts the
            carousel first with the title underneath it.

            LEFT-aligned like INCOMING and MERCHANDISE: marginLeft 0 with an
            auto RIGHT margin parks the box against the panel's left edge, and
            .hero-m-panel's clamp(20px, 6vw, 32px) gutter is the padding that
            holds it off the screen edge.

            fallbackRatio is 3.6 rather than STAR-NIGHT's 4 because the string
            is two glyphs shorter — the ratio is the width-to-height estimate
            used before the font measures, so it has to track glyph count or
            the heading jumps on first paint. */}
        <StretchedText
          text="OUR EVENTS"
          stretch={1.25}
          fallbackRatio={3.6}
          tone="white"
          outline={false}
          className="max-w-[300px]"
          style={{
            width: "72%",
            marginLeft: "0",
            marginRight: "auto",
            marginBottom: "clamp(56px, 9vh, 96px)",
          }}
        />

        {/* Carousel row — the frame is narrower than the panel so the arrows can
            sit in the gutters either side rather than overlapping the photo.

            Position is set by an auto LEFT margin against a fixed right margin,
            not mx-auto: at 78% wide the remaining 22% splits to 11% per side
            when centred, so a right margin below 11% pushes the frame right.
            7% shifts it ~4% of the panel width rightward.

            Floor on the right margin: the next/prev arrows overhang the frame
            by 13%, so dropping this much lower starts pushing the right arrow
            past the panel gutter and off screen. */}
        <div
          className="relative w-[78%]"
          style={{ marginLeft: "auto", marginRight: "10.5%" }}
        >
          <motion.div
            className="gradient-ring w-full overflow-hidden rounded-[14px] p-[5px]"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            dragMomentum={false}
            onDragEnd={handleDragEnd}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[10px] bg-black/25">
              <AnimatePresence mode="wait">
                <motion.div
                  key={carouselIndex}
                  className="absolute inset-0"
                  initial={{ opacity: 0, x: 32 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -32 }}
                  transition={{ duration: 0.4, ease: "easeInOut" }}
                >
                  {/* Blurred backdrop, only for "contain" slides. A contained
                      image can't fill a 4:3 frame — matching both would mean
                      cropping or distorting it — so instead a zoomed, blurred
                      copy of the SAME image fills the letterbox strips. The
                      bars pick up the artwork's own colours, so the frame reads
                      as full while the painting stays whole.

                      scale-110 hides the blur's soft edge, which would
                      otherwise show as a pale seam at the frame border. */}
                  {(STAR_NIGHT_SLIDES[carouselIndex].fit ?? "cover") === "contain" && (
                    <img
                      src={STAR_NIGHT_SLIDES[carouselIndex].src}
                      alt=""
                      aria-hidden="true"
                      draggable="false"
                      loading="eager"
                      decoding="async"
                      className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
                    />
                  )}
                  <img
                    src={STAR_NIGHT_SLIDES[carouselIndex].src}
                    alt={STAR_NIGHT_SLIDES[carouselIndex].title}
                    /* object-fit comes from the slide, defaulting to cover.
                       "contain" keeps the image whole and lets the blurred
                       backdrop above fill what's left. */
                    className="relative h-full w-full"
                    style={{ objectFit: STAR_NIGHT_SLIDES[carouselIndex].fit ?? "cover" }}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    draggable="false"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Arrows use the shared .carousel-arrow classes — the same bare
              stroked glyph and horizontal stretch-on-press as desktop, rather
              than the circular buttons this panel had before.

              Negative offsets place them outside the frame, in the space freed
              by narrowing it to 78%. */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="carousel-arrow carousel-arrow-prev absolute left-[-13%] top-1/2 z-10"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.7" strokeLinecap="butt" strokeLinejoin="miter">
              <path d="M20 12H5" />
              <path d="M10 7L5 12L10 17" />
            </svg>
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="carousel-arrow carousel-arrow-next absolute right-[-13%] top-1/2 z-10"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.7" strokeLinecap="butt" strokeLinejoin="miter">
              <path d="M4 12h15" />
              <path d="M14 7l5 5-5 5" />
            </svg>
          </button>
        </div>

        {/* Dots — mt-2 rather than mt-4: the carousel-to-title gap is the sum of
            this margin, the dot row's own height and the title's marginTop, so
            tightening the space means trimming this too, not just the title. */}
        <div className="mt-2 flex justify-center gap-2">
          {STAR_NIGHT_SLIDES.map((slide, i) => (
            <button
              key={slide.title}
              type="button"
              onClick={() => goTo(i)}
              /* Names the destination rather than "slide 3", which tells a
                 screen-reader user nothing about where they're going. */
              aria-label={`Show ${slide.title}`}
              aria-current={i === carouselIndex}
              className={`h-2 rounded-full transition-all duration-300 ${i === carouselIndex ? "w-6 bg-white" : "w-2 bg-white/30"}`}
            />
          ))}
        </div>

        {/* Slide title — below the carousel and CENTRED, matching desktop.
            Reads from STAR_NIGHT_SLIDES, so it changes with the photo.

            Rendered as a plain h2 with a FIXED font-size, NOT StretchedText.
            StretchedText scales its glyphs to fill a fixed-width box, so the
            rendered size comes out inversely proportional to the glyph count —
            QAWWALI (7 chars) got stretched to the same width as KAVI SAMMELAN
            (13) and so drew far larger. A font-size is per-glyph, so every
            title now renders identically regardless of length.

            scaleY mirrors the desktop h2's vertical stretch so the two views
            share one look. It sits on the h2 rather than the motion wrapper
            because framer-motion animates `transform` for the y offset and
            would otherwise overwrite it mid-animation.

            The wrapper keeps a fixed height so a title that wraps to two lines
            can't shift the copy and button below it. */}
        <div
          className="relative"
          style={{
            height: "clamp(20px, 3.4vh, 30px)",
            marginTop: "clamp(4px, 1vh, 8px)",
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={carouselIndex}
              className="absolute inset-x-0 top-0"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: "easeInOut" }}
            >
              <h2
                className="font-dorsa select-none text-center uppercase leading-none text-white"
                style={{
                  fontSize: "clamp(26px, 7.5vw, 38px)",
                  letterSpacing: "0.08em",
                  transform: "scaleY(1.3)",
                  transformOrigin: "top center",
                }}
              >
                {STAR_NIGHT_SLIDES[carouselIndex].title}
              </h2>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* marginTop here is the TITLE-to-copy gap, back at its original value.
            It was trimmed when the title moved below the carousel, which is a
            separate gap from the carousel-to-title one above. */}
        <p
          className="font-sans mx-auto max-w-[38ch] text-center font-medium leading-[1.7] text-white/70"
          style={{ ...smallText, marginTop: "clamp(28px, 5vh, 52px)" }}
        >
          Events that bring people together and energy that refuses to sit still.
          Big moments, loud cheers, and a little bit of madness&mdash;just how we like it.
        </p>
        <div
          className="flex justify-center"
          style={{ marginTop: "clamp(32px, 5.5vh, 36px)" }}
        >
          <Button variant="explore" onClick={() => navigate("/events")}>EXPLORE</Button>
        </div>
      </div>

      {/* ══════════ PANEL 4 — MERCHANDISE ══════════
          The top padding is what separates this heading from the star-night
          EXPLORE button above — that boundary is the sum of the previous
          panel's pb-[7vh] and this value.

          Set inline rather than as a pt-[...] utility: a brand-new Tailwind
          arbitrary value only exists if the JIT scanner regenerated the sheet,
          and a missed regeneration drops the class silently with no error. An
          inline style always applies. */}
      {/* paddingBottom is the gap between Shop Now and the footer gradient. It
          sits inside the panel, below the button, so changing it moves only the
          footer's start — nothing above it shifts. */}
      <div
        className="hero-m-panel relative w-full"
        style={{
          paddingTop: "clamp(190px, 30vh, 300px)",
          paddingBottom: "clamp(56px, 12vh, 104px)",
        }}
      >
        {/* No Mridang logo here — mobile only. The desktop merchandise layer is
            a separate render tree and keeps its logo beside the heading.

            justify-start plus an auto right margin LEFT-aligns the heading
            against the panel's left edge — the same pattern the INCOMING and
            STAR-NIGHT headings now use. The panel gutter,
            clamp(20px, 6vw, 32px), is the padding holding it off the screen
            edge. Width is unchanged, so the glyphs keep their size; narrowing
            it would shorten them, since StretchedText scales to fill its
            width. */}
        <div className="flex items-end justify-start">
          <StretchedText
            text="MERCHANDISE"
            stretch={1.25}
            fallbackRatio={4.6}
            tone="white"
            outline={false}
            className="min-w-0"
            style={{ width: "65%", marginRight: "auto" }}
          />
        </div>

        {/* Product image. The box is centred by mx-auto; the extra translateX
            is an OPTICAL correction, because the jacket/bandana PNGs don't have
            their subject centred within the file. object-contain centres the
            image's bounding box, not the visible product, so a mathematically
            centred box still reads as sitting left.

            Width is a % of the padded panel rather than 74vw — vw ignores the
            panel gutters, so the two disagree about where centre is. */}
        <div
          className="relative mx-auto mt-6 aspect-square w-[60%] max-w-[300px]"
          style={{ transform: "translateX(32%)" }}
        >
          <AnimatePresence mode="wait">
            <motion.img
              key={merchIndex}
              src={MERCH_PRODUCTS[merchIndex].src}
              alt={MERCH_PRODUCTS[merchIndex].label}
              className="h-full w-full select-none object-contain drop-shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
              draggable="false"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.35, ease: "easeInOut" }}
            />
          </AnimatePresence>
        </div>

        {/* Product thumbnails, pushed further below the main image. */}
        <div
          className="flex justify-center gap-2.5"
          style={{ marginTop: "clamp(28px, 5vh, 52px)" }}
        >
          {MERCH_PRODUCTS.map((product, i) => (
            <button
              key={product.label}
              type="button"
              onClick={() => setMerchIndex(i)}
              aria-label={`Show ${product.label}`}
              aria-pressed={i === merchIndex}
              className={`merch-thumb overflow-hidden rounded-md transition-colors duration-300 ${i === merchIndex ? "merch-thumb-active" : "opacity-70"}`}
            >
              <img src={product.src} alt="" className="h-full w-full rounded-[6px] object-cover" />
            </button>
          ))}
        </div>

        <p
          className="font-sans mx-auto max-w-[38ch] text-center font-medium leading-[1.8] text-white/80"
          style={{ ...smallText, marginTop: "clamp(28px, 5vh, 52px)" }}
        >
          Merchandise that lets you wear the vibe, not just the logo. Pieces with a little
          tradition, a little attitude, and a whole lot of personality. Made to rep Mridang
          long after the music stops and the lights go down.
          {/* Block-level span in the same <p>, matching how the About tagline is
              handled: one paragraph semantically, its own line visually. No
              whitespace-nowrap — at the mobile type floor this line would
              overflow the panel gutters on a 320px screen. */}
          <span className="mt-2 block font-bold text-white">
            Old roots. Fresh fits. Same soul.
          </span>
        </p>
        {/* The previous value was clamp(32px, 5.5vh, 16px) — a malformed clamp,
            since the max (16px) is below the min (32px). CSS resolves that by
            clamping the max up to the min, so it was pinned at a flat 32px and
            the 5.5vh never applied. Now a valid range, and larger, which is what
            actually pushes the button down. */}
        <div
          className="flex justify-center"
          style={{ marginTop: "clamp(44px, 7vh, 72px)" }}
        >
          <Button variant="explore" onClick={() => navigate("/merch")}>Shop Now</Button>
        </div>
      </div>

      {/* ══════════ PANEL 5 — FOOTER INFO ══════════
          The asymmetric padding is deliberate: a small paddingTop keeps the
          content pinned near the top edge of the gradient, and the extra height
          is added BELOW it via paddingBottom. So the footer can be made taller
          or shorter without the columns drifting down from the top. */}
      <div
        className="hero-m-panel w-full"
        style={{
          background:
            "linear-gradient(105deg, #5E0000 0%, rgba(94,0,0,0.55) 45%, rgba(54,7,10,0) 100%)",
          paddingTop: "11px",
          paddingBottom: "clamp(34px, 5vh, 52px)",
        }}
      >
        {/* Single row: logos · Navigations · Socials · Contacts.

            The institute address block ("Indian Institute of … 177209") is
            deliberately gone from the mobile footer — with four items sharing one
            row there isn't width for it, and the same information is still
            reachable through the Contacts links.

            items-start, not items-center: every group's first line then sits on
            the same top edge, which is what puts the three column headings on a
            shared horizontal line. With items-center the shorter groups were
            centred against the tallest one, so their headings drifted downward.

            justify-between spreads the four groups across the panel width. */}
        <div className="flex items-start justify-between gap-2">
          {/* Logos side by side on one line, sharing the row's top edge with the
              column headings. */}
          <div className="flex shrink-0 flex-row items-center gap-1.5">
            <img
              src={mrImg}
              alt="Mridang"
              className="h-[48px] w-auto object-contain"
              style={{ filter: "drop-shadow(2px 0 2px rgba(0,0,0,0.9))" }}
            />
            {/* Nudged left with a negative marginLeft rather than a transform:
                the margin also gives the width back to the row, so the three
                text columns to the right don't get squeezed by the larger logo.
                The parent's gap-1.5 (6px) is the baseline this pulls against. */}
            <img
              src={iiituLogo}
              alt="IIIT Una"
              className="h-[41px] w-auto object-contain"
              style={{ marginLeft: "-12px" }}
            />
          </div>

          {/* Navigations */}
          {/* shrink-0, not min-w-0: min-w-0 would let the column collapse below
              its content and force the nowrap links to overflow. */}
          <nav aria-label="Footer navigation" className="flex shrink-0 flex-col gap-0.5">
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
                {/* nowrap now that the column sizes to its content rather than
                    being pinned to a third of the panel width. */}
                <span className="whitespace-nowrap">{social.label}</span>
              </a>
            ))}
          </div>

          {/* Contacts — last group in the row. mridang@iiitu.ac.in is the widest
              string in the footer, so it's what sets the floor on how small this
              type has to be for all four groups to share one line. */}
          <div className="flex shrink-0 flex-col gap-0.5">
            <span
              className="font-serif font-bold text-white"
              style={{ fontSize: "clamp(9px, 2.4vw, 11px)" }}
            >
              Contacts
            </span>
            {/* nowrap now that the column sizes to its content — break-all was
                only needed when the grid pinned this to a third of the panel. */}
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

    </section>
  );
}

/* COUNTDOWN_UNITS used to be a hardcoded 45:16:43:12. It is now
   produced live by useCountdown() inside each component below, which
   returns the identical [{ value, label }] shape, so the markup that
   maps over it is unchanged. */

/* ── About collage images ──
   COL1 is the BEHIND layer, COL2 the FRONT layer: COL2's tiles are listed later
   in COLLAGE_TILES, and with absolutely positioned siblings the later element
   paints on top. So the front tiles overlap the behind ones, which is what the
   composition relies on.

   Within each layer the order is top → second → third → bottom, matching the
   ascending `top` percentages in COLLAGE_TILES below. */
const COLLAGE_IMAGES_COL1 = [
  behindTopImg,
  behindSecondImg,
  behindThirdImg,
  behindBottomImg,
];

const COLLAGE_IMAGES_COL2 = [
  frontTopImg,
  frontSecondImg,
  frontThirdImg,
  frontBottomImg,
];

/* ── Collage tile geometry ──
   The eight tile positions from the desktop About layer, extracted so the
   mobile collage renders the same composition from one source instead of a
   hand-copied duplicate that can drift out of sync.

   All values are percentages of the container, which is why the container's
   aspect ratio has to be pinned wherever this is used. */
const COLLAGE_TILES = [
  { src: COLLAGE_IMAGES_COL1[0], top: "0",       right: "0",        width: "24.3%", height: "12%" },
  { src: COLLAGE_IMAGES_COL1[1], top: "20.6%",   left: "14.9%",     width: "39%",   height: "15.7%" },
  { src: COLLAGE_IMAGES_COL2[0], top: "13.8%",   right: "0",        width: "42.5%", height: "22.5%" },
  { src: COLLAGE_IMAGES_COL1[2], top: "38.4%",   left: "0",         width: "42.3%", height: "25.9%" },
  { src: COLLAGE_IMAGES_COL2[1], top: "38.4%",   right: "0",        width: "53.7%", height: "25.9%" },
  { src: COLLAGE_IMAGES_COL1[3], top: "66.3%",   left: "11.2%",     width: "49.2%", height: "17.5%" },
  { src: COLLAGE_IMAGES_COL2[2], top: "66.3%",   right: "0",        width: "37%",   height: "33.7%" },
  { src: COLLAGE_IMAGES_COL2[3], top: "86%",     left: "35.1%",     width: "25.3%", height: "14%" },
];

/* ── Event Carousel Slides ──
   Each slide owns its own title, so the heading under the carousel changes
   with the photo instead of being hard-coded to STAR-NIGHT. Both the desktop
   and mobile trees read from this one array, which is what keeps the two in
   step — a per-tree list would let the titles drift apart.

   `title` is what renders under the frame.

   `fit` is optional and defaults to "cover". Cover fills the frame and crops
   whatever doesn't fit, which is right for photos where the subject is
   off-centre or the edges don't matter. Set it to "contain" for an image that
   must be seen whole — the art exhibition painting is one, since cover was
   slicing its edges off. Contain scales the image down until it fits, so it
   renders slightly smaller with a little empty frame around it. */
const STAR_NIGHT_SLIDES = [
  { src: starNightImg, title: "STAR NIGHT", eventId: null },
  { src: kaviSammelanImg, title: "KAVI SAMMELAN", eventId: "alfaz" },
  { src: dancerDenImg, title: "DANCER'S DEN", eventId: "raqs-e-taal" },
  { src: fashionShowImg, title: "FASHION SHOW", eventId: "andaaz-fashion-show" },
  { src: battleOfBandsImg, title: "BATTLE OF BANDS", eventId: "battle-of-bands" },
  { src: qawwaliImg, title: "QAWWALI", eventId: null },
  { src: rapShowcaseImg, title: "RAP SHOWCASE", eventId: "kalamkar" },
  { src: flashMobImg, title: "FLASH MOB", eventId: null },
  { src: skitImg, title: "SKIT", eventId: "rangmanch" },
  { src: djNightImg, title: "DJ NIGHT", eventId: null },
  { src: artExhibitionImg, title: "ART EXHIBITION", fit: "contain", eventId: "rang-e-rivayat" },
];

/* Kept as a derived list so the existing image-only lookups (neighbour frames,
   dots) don't each have to map over the slide objects. */
const STAR_NIGHT_IMAGES = STAR_NIGHT_SLIDES.map((slide) => slide.src);

/* ── Merchandise Products ── */
const MERCH_PRODUCTS = [
  { src: jacketImg, label: "Jacket" },
  { src: jacket2Img, label: "Jacket 2" },
  { src: bandanaImg, label: "Bandana" },
  { src: bandana2Img, label: "Bandana 2" },
];

export default function HeroSection() {
  const isMobile = useIsMobile();
  const COUNTDOWN_UNITS = useCountdown();
  /* Client-side navigation — see the note in HeroSectionMobile. Called
     unconditionally, before the isMobile early-return below, because hooks must
     run in the same order on every render. */
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  const containerRef = useRef(null);

  // ── Scroll States ──
  const [isAbout, setIsAbout] = useState(false);
  const [isStarNight, setIsStarNight] = useState(false);
  const [isMerch, setIsMerch] = useState(false);
  const [isMerchVertical, setIsMerchVertical] = useState(false);

  const [carouselIndex, setCarouselIndex] = useState(0);
  const [merchProductIndex, setMerchProductIndex] = useState(0);
  const autoPlayRef = useRef(null);

  /* ── Product image box size, measured ──
     The merch thumbnail strip animates between "centred under the image" and
     "centred beside the image". Those coordinates depend on the image box's
     pixel size, and the box is sized with clamp()/vw/vh so its value isn't
     knowable from JS without measuring.

     They have to be NUMBERS: framer-motion interpolates numeric x/y natively,
     but cannot tween between two different calc() strings — it would snap
     instead of animate, which is the jump this whole sequence was suffering
     from. ResizeObserver keeps them correct through window resizes. */
  const merchImageRef = useRef(null);
  const [merchBox, setMerchBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (isMobile) return;
    const node = merchImageRef.current;
    if (!node) return;

    const measure = () => {
      setMerchBox({ width: node.offsetWidth, height: node.offsetHeight });
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isMobile]);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"]
  });

  /* ── One section per scroll gesture (desktop only) ─────────────────
     The hero is a 450vh section whose scroll progress drives five states, with
     thresholds at 0.15 / 0.42 / 0.72 / 0.85. Native scrolling is continuous, so
     a single fast wheel flick or trackpad swipe covers several hundred pixels
     and crosses two or three of those thresholds at once — which is why the page
     appeared to shoot to the bottom.

     This intercepts wheel input while the hero is on screen and converts it into
     discrete steps: one gesture moves exactly one section, no matter how hard
     it's thrown.

     How it works:
       - preventDefault stops the browser's own scrolling, so distance travelled
         no longer depends on how fast the wheel spun. The listener must be
         { passive: false } or preventDefault is ignored.
       - STOPS are absolute progress values, one per state, each sitting in the
         MIDDLE of its band rather than on a threshold. Landing mid-band means a
         sub-pixel rounding error can't flip the state back and forth.
       - `animating` gates input for the duration of the smooth scroll. Without
         it, the inertia tail of one trackpad swipe would immediately queue
         several more steps.

     Deliberately scoped:
       - Desktop only. Touch scrolling is untouched, and the mobile hero is a
         separate flat-flow tree that should scroll normally.
       - Released at both ends: at the last stop a further downward gesture is
         allowed through so the page continues into the sections below the hero,
         and at the first stop an upward one scrolls back to the top. Otherwise
         the hero would trap the page.
       - Skipped entirely when the user prefers reduced motion, since the
         animated scroll is the whole mechanism. */
  useEffect(() => {
    if (isMobile) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    /* `mounted` is a dependency purely to re-run this once the desktop tree has
       rendered. containerRef is attached to the desktop <section>, so on the
       very first pass it is still null and an early return here would leave the
       listener permanently unattached. */
    const node = containerRef.current;
    if (!node) return;

    /* One stop per state, positioned inside its band. */
    const STOPS = [0.05, 0.28, 0.57, 0.78, 0.93];

    let animating = false;
    let frame = 0;

    /* The authoritative stop index. Tracked explicitly rather than derived from
       scroll position on every event, because during a tween the page is
       physically BETWEEN two stops — reading position mid-flight returned
       whichever stop happened to be nearer, so a second gesture could resolve to
       the stop we were already leaving and appear to do nothing. That is the
       "sometimes I have to scroll several times" symptom.

       null means "not yet known"; the first gesture resolves it from position. */
    let index = null;

    /* Duration of one section step, in ms. THE knob for scroll speed. */
    const STEP_MS = 900;

    /* Hand-rolled scroll tween instead of window.scrollTo({ behavior: "smooth" }).
       Two reasons the native version was still fast:

         1. Its duration is fixed by the browser (roughly 300ms in Chrome) and
            cannot be configured, so the step was always a quick snap regardless
            of anything set here.
         2. index.css sets `scroll-behavior: smooth` on html, which makes the
            browser own the animation for ANY programmatic scroll — including a
            plain scrollTo — so its timing could not be overridden.

       Driving scrollTop frame by frame takes that away from the browser: the
       duration is exactly STEP_MS and the easing is ours. `behavior: "instant"`
       on each frame is what defeats the stylesheet's scroll-behavior, which
       would otherwise try to smooth each individual step and fight this. */
    const glideTo = (target) => {
      cancelAnimationFrame(frame);

      const start = window.scrollY;
      const distance = target - start;
      if (Math.abs(distance) < 1) {
        animating = false;
        return;
      }

      const startTime = performance.now();
      /* easeInOutCubic — symmetric, so it accelerates and settles evenly. An
         ease-out curve front-loads the movement and reads as a snap even over a
         long duration. */
      const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

      const tick = (now) => {
        if (isScrollLocked()) {
          animating = false;
          return;
        }

        const t = Math.min(1, (now - startTime) / STEP_MS);
        window.scrollTo({ top: start + distance * ease(t), behavior: "instant" });

        if (t < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          /* Released immediately on completion. There is no cooldown tail: the
             gesture grouping below already prevents a single fling from stepping
             twice, and an extra delay here only made a deliberate second scroll
             feel ignored. */
          animating = false;
        }
      };

      frame = requestAnimationFrame(tick);
    };

    const currentIndex = () => {
      const { top, height } = node.getBoundingClientRect();
      const scrollable = height - window.innerHeight;
      if (scrollable <= 0) return 0;

      const progress = Math.min(1, Math.max(0, -top / scrollable));

      /* Nearest stop, so a step always moves relative to where the page
         actually is — including after a scrollbar drag or an anchor jump. */
      let nearest = 0;
      let best = Infinity;
      STOPS.forEach((stop, i) => {
        const d = Math.abs(stop - progress);
        if (d < best) {
          best = d;
          nearest = i;
        }
      });
      return nearest;
    };

    /* ── Gesture tracking ──
       A wheel "gesture" is not one event. One trackpad flick emits dozens of
       wheel events as its inertia decays; a mouse wheel emits one per notch.

       A gesture ends once the event stream has been QUIET for GESTURE_GAP. Each
       swallowed inertia event refreshes that quiet-period clock, so a long fling
       remains one gesture even after the visual tween has finished. A genuine
       second scroll only starts after wheel input has actually stopped. */
    const GESTURE_GAP = 320;
    let gestureEndsAt = 0;

    /* gestureEndsAt must only ever move FORWARD. It is now seeded from the
       tween's completion time when a step fires, so a later swallowed event
       computing `now + GESTURE_GAP` would otherwise SHORTEN the guard and
       reopen the hole this is meant to close. */
    const holdUntil = (until) => {
      if (until > gestureEndsAt) gestureEndsAt = until;
    };

    /* Can this wheel event scroll something it is actually pointing at?

       Both wheel handlers below preventDefault whenever the shared lock is held,
       which is what keeps the page pinned behind an overlay. The problem is that
       an overlay can have a scrollable panel of its OWN -
       CampusAmbassadorPopup renders inside this hero and its dialog is
       `max-height: min(760px, 100dvh - 40px); overflow-y: auto` - so blocking
       every wheel event also blocked scrolling within the popup. Wherever its
       content overflowed, the wheel did nothing at all.

       So before swallowing an event, walk up from its target looking for a
       scrollable ancestor with room left to move in the wheel's direction. If
       there is one, the event is that panel's business and is left alone. The
       "room left" part matters: at the end of a panel's scroll the event has to
       go back to being swallowed, or it would chain out to the page and scroll
       the background behind the overlay.

       Only consulted while the lock is held, so unlocked hero stepping keeps its
       existing behaviour exactly. */
    const canScrollInside = (event) => {
      const delta = event.deltaY;
      if (!delta) return false;

      let node = event.target instanceof Element ? event.target : null;

      while (node && node !== document.body && node !== document.documentElement) {
        const overflowY = getComputedStyle(node).overflowY;

        if (
          (overflowY === "auto" || overflowY === "scroll") &&
          node.scrollHeight > node.clientHeight
        ) {
          /* 1px of tolerance: scrollTop is fractional at non-integer zoom and
             on high-DPI displays, so an exact comparison never reports "at the
             bottom" and the last event would leak to the page. */
          const atTop = node.scrollTop <= 0;
          const atBottom =
            node.scrollTop + node.clientHeight >= node.scrollHeight - 1;

          if (delta < 0 ? !atTop : !atBottom) return true;
        }

        node = node.parentElement;
      }

      return false;
    };

    const onWheel = (event) => {
      // Allow browser zoom (Ctrl+wheel or pinch-to-zoom)
      if (event.ctrlKey || event.metaKey) {
        return; // Don't interfere with zoom
      }

      if (isScrollLocked()) {
        if (!canScrollInside(event)) event.preventDefault();
        return;
      }

      const { top, height } = node.getBoundingClientRect();
      const scrollable = height - window.innerHeight;
      if (scrollable <= 0) return;

      /* Only engage while the hero fills the viewport. The 1px tolerance keeps
         the handler live at the exact final stop, so a fling's tail can't slip
         into native scrolling there. */
      const inRange = top <= 1 && -top <= scrollable + 1;
      if (!inRange) {
        index = null;
        return;
      }

      const now = performance.now();

      /* Resolve the index from real position only when we don't already know it:
         on the first gesture, or after the page has been scrolled by some other
         means (scrollbar drag, anchor jump, re-entering the hero). */
      if (index === null) index = currentIndex();

      const down = event.deltaY > 0;
      const target = index + (down ? 1 : -1);

      /* Leaving the hero at either end. Allowed only once the current gesture
         has fully expired, so the tail of a fling cannot carry the page past the
         hero — that leak is what sent a fast scroll straight to the bottom. */
      if (target < 0 || target > STOPS.length - 1) {
        if (now < gestureEndsAt) {
          event.preventDefault();
          holdUntil(now + GESTURE_GAP);
        } else {
          index = null;
        }
        return;
      }

      /* Inside the hero every event is ours. preventDefault comes first so
         nothing that gets swallowed below can reach the browser. */
      event.preventDefault();

      /* Mid-gesture inertia, or a step still animating — swallow it.

         The window is extended for every inertia event, so the gesture remains
         locked until wheel input has been quiet for 320ms. That prevents a long
         trackpad fling or a row of mouse-wheel notches from becoming a second
         section step as soon as the visual tween completes. */
      if (now < gestureEndsAt || animating) {
        holdUntil(now + GESTURE_GAP);
        return;
      }

      /* A new gesture: step exactly one section, right now.

         The guard is seeded from when the tween will FINISH, not from now.
         Previously this was `now + GESTURE_GAP`, and because only incoming
         events pushed it forward, a wheel roll whose events stopped before
         the 900ms tween ended left the window expired for the rest of the
         step - with `animating` (released with no cooldown) as the only
         remaining guard. The first notch after the tween then stepped again,
         which is the double-jump: 2-3 wheel notches landing two sections on.

         STEP_MS + GESTURE_GAP gives every step the same predictable cooldown
         regardless of input device, instead of depending on how densely the
         device happens to emit events. A physical wheel spaces notches
         100-200ms apart, which straddled the old bare 140ms window; a
         trackpad emits every ~16ms and grouped fine, which is why this only
         showed up with a mouse. */
      index = target;
      holdUntil(now + STEP_MS + GESTURE_GAP);
      animating = true;
      glideTo(node.offsetTop + STOPS[target] * scrollable);
    };

    /* While a step is animating, swallow any wheel event outright. Without this
       the tween and the browser can both be scrolling at once, which lands the
       page somewhere between two stops.

       The scroll-locked case defers to canScrollInside for the same reason as
       onWheel above: an overlay's own scrollable panel must keep working. The
       `animating` case does NOT - a hero tween is in flight and nothing should
       be competing with it, and no overlay is open during one anyway. */
    const onWheelCapture = (event) => {
      if (animating) {
        event.preventDefault();
        return;
      }

      if (isScrollLocked() && !canScrollInside(event)) {
        event.preventDefault();
      }
    };

    window.addEventListener("wheel", onWheelCapture, { passive: false, capture: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("wheel", onWheelCapture, { capture: true });
      window.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(frame);
    };
  }, [isMobile, mounted]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    // Five-state system: Hero → About → Star Night → Merch Horizontal → Merch Vertical
    if (latest > 0.85) {
      if (!isMerchVertical) setIsMerchVertical(true);
      if (!isMerch) setIsMerch(true);
      if (!isStarNight) setIsStarNight(true);
      if (!isAbout) setIsAbout(true);
    } else if (latest > 0.72) {
      if (isMerchVertical) setIsMerchVertical(false);
      if (!isMerch) setIsMerch(true);
      if (!isStarNight) setIsStarNight(true);
      if (!isAbout) setIsAbout(true);
    } else if (latest > 0.42) {
      if (isMerchVertical) setIsMerchVertical(false);
      if (isMerch) setIsMerch(false);
      if (!isStarNight) setIsStarNight(true);
      if (!isAbout) setIsAbout(true);
    } else if (latest > 0.15) {
      if (isMerchVertical) setIsMerchVertical(false);
      if (isMerch) setIsMerch(false);
      if (isStarNight) setIsStarNight(false);
      if (!isAbout) setIsAbout(true);
    } else {
      if (isMerchVertical) setIsMerchVertical(false);
      if (isMerch) setIsMerch(false);
      if (isStarNight) setIsStarNight(false);
      if (isAbout) setIsAbout(false);
    }
  });

  /* ── Carousel Navigation ──
     nextSlide/prevSlide are the AUTOMATIC steps. The arrow buttons call the
     goNext/goPrev wrappers below instead, which additionally bump manualStep. */
  const nextSlide = useCallback(() => {
    setCarouselIndex((prev) => (prev + 1) % STAR_NIGHT_IMAGES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCarouselIndex((prev) => (prev - 1 + STAR_NIGHT_IMAGES.length) % STAR_NIGHT_IMAGES.length);
  }, []);

  /* Bumped only by a real click on an arrow. It's a dependency of the autoplay
     effect, so incrementing it tears down the running interval and starts a
     fresh one — which is what gives a manual step a full 8s dwell instead of
     being cut short by whatever time was left on the old timer.

     A counter rather than a boolean: two clicks in a row must each be a distinct
     value or the effect wouldn't re-run on the second one. And deliberately NOT
     carouselIndex, which also changes on auto-advance and so would restart the
     timer on every automatic tick too — harmless, but it makes the interval
     meaningless. */
  const [manualStep, setManualStep] = useState(0);

  const goNext = useCallback(() => {
    setManualStep((n) => n + 1);
    nextSlide();
  }, [nextSlide]);

  const goPrev = useCallback(() => {
    setManualStep((n) => n + 1);
    prevSlide();
  }, [prevSlide]);

  /* Auto-advance carousel every 8s when Star Night is active */
  useEffect(() => {
    if (isStarNight && !isMerch) {
      autoPlayRef.current = setInterval(nextSlide, 8000);
    } else {
      clearInterval(autoPlayRef.current);
    }
    return () => clearInterval(autoPlayRef.current);
  }, [isStarNight, isMerch, nextSlide, manualStep]);

  const transitionConfig = { duration: 4, ease: [0.16, 1, 0.3, 1] };
  const fastTransition = { duration: 2, ease: "easeOut" };

  /* Shared config for every `layout` animation in the merch thumbnail strip.
     It has to be passed EXPLICITLY to each element that carries `layout`,
     including the buttons — framer-motion does not inherit a parent's
     transition for layout animations, and an element without one falls back to
     a default SPRING. A spring overshoots its target, which is exactly the
     "bulge out and then settle" on the horizontal-to-vertical switch.

     A tween with a fixed duration cannot overshoot, so the strip eases straight
     into place. One shared object also keeps the container and its children on
     the same clock; mixing the 4s transitionConfig on the parent with a spring
     on the children made them visibly fight each other mid-flight. */
  const layoutTransition = { duration: 1.2, ease: [0.4, 0, 0.2, 1] };

  /* Carousel slide transition — slow enough to actually watch the slides travel
     between positions.

     The ease is a gentle symmetric curve rather than the previous
     [0.32, 0.72, 0, 1]. That one front-loaded almost all the movement into the
     first third and then crawled, which reads as a snap followed by a drift no
     matter how long the duration is. Easing in and out evenly is what makes a
     long duration feel smooth instead of merely slow.

     Still not transitionConfig (4s) — that drives the big scroll-state moves,
     and a slide change at 4s stops feeling like a transition and starts feeling
     broken. */
  const carouselTransition = { duration: 1.6, ease: [0.4, 0, 0.3, 1] };

  /* Signed distance from the active slide, wrapped to the shorter way round the
     list, so slide 0 sits immediately right of the last slide instead of ten
     places away. That's what lets the track wrap without a visible jump. */
  const slideOffset = (i) => {
    const n = STAR_NIGHT_SLIDES.length;
    let d = i - carouselIndex;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };

  /* Helpers */
  const aboutOnly = isAbout && !isStarNight;
  const starNightOnly = isStarNight && !isMerch;

  /* ── Mobile layout — no scroll-jacking ── */
  if (isMobile) return <HeroSectionMobile />;

  return (
    <section ref={containerRef} id="hero" className="relative w-full h-[450vh]">

      {/* ── STICKY CONTAINER (Reverted to normal) ── */}
      <div className="sticky top-0 w-full h-screen overflow-hidden">

        {!isAbout && <CampusAmbassadorPopup />}

        {/* ── MRIDANG Back Layer (Gradient Fill) ── */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center z-10 px-[2%]"
          initial={false}
          animate={{ y: isAbout ? "-100vh" : "0vh", opacity: isAbout ? 0 : 1 }}
          transition={transitionConfig}
        >
          <div className={`w-full flex justify-center ${mounted ? "animate-slide-up" : "opacity-0"}`} style={{ animationFillMode: "both" }}>
            <svg
              className="hero-title select-none"
              style={{ height: "72vh", width: "auto", transform: "scaleY(1.5) scaleX(2.1) scale(1)", transformOrigin: "center center" }}
              viewBox="0 0 600 280"
              preserveAspectRatio="xMidYMid meet"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="fillGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="05%" stopColor="#FFFFFF" />
                  <stop offset="40%" stopColor="#FFB6B6" />
                  <stop offset="85%" stopColor="#320708" />
                </linearGradient>
              </defs>
              <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="url(#fillGrad)" stroke="none" fontFamily="'Dorsa', sans-serif" fontSize="280">MRIDANG</text>
            </svg>
          </div>
        </motion.div>

        {/* ── MRIDANG Front Layer (Outline Style) ── */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center z-[25] px-[2%] pointer-events-none"
          initial={false}
          animate={{ y: isAbout ? "-100vh" : "0vh", opacity: isAbout ? 0 : 1 }}
          transition={transitionConfig}
        >
          <div className={`w-full flex justify-center ${mounted ? "animate-slide-up" : "opacity-0"}`} style={{ animationFillMode: "both" }}>
            <svg
              className="hero-title select-none"
              style={{ height: "72vh", width: "auto", transform: "scaleY(1.5) scaleX(2.1) scale(1)", transformOrigin: "center center" }}
              viewBox="0 0 600 280"
              preserveAspectRatio="xMidYMid meet"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="outlineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="05%" stopColor="#FFFFFF" />
                  <stop offset="40%" stopColor="#FFB6B6" />
                  <stop offset="85%" stopColor="#320708" />
                </linearGradient>
              </defs>
              <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="none" stroke="url(#outlineGrad)" strokeWidth="1" fontFamily="'Dorsa', sans-serif" fontSize="280">MRIDANG</text>
            </svg>
          </div>
        </motion.div>

        {/* ── Radio Image ──
            z-[20] sits BETWEEN the two MRIDANG layers: above the gradient fill
            (z-10), below the outline (z-25). The outline strokes therefore draw
            across the radio while the fill stays behind it — that interleaving
            is the woven-into-the-type look. Leave this as-is. */}
        <div className={`absolute z-[20] top-[10vh] right-[-5%] w-[60vh] max-w-[600px] min-w-[350px] ${mounted ? "animate-slide-up" : "opacity-0"}`} style={{ animationDelay: "400ms", animationFillMode: "both" }}>
          <motion.div
            initial={false}
            animate={{
              x: isAbout ? "50vw" : "0vw",
              y: isAbout ? "-100vh" : "0vh",
              rotate: isAbout ? -45 : 0
            }}
            transition={transitionConfig}
            className="w-full h-full"
          >
            <div className="animate-float">
              <img src={radioImg} alt="Vintage Radio" draggable="false" className="w-full select-none opacity-95" />
              <img src={radioControl} alt="Control" draggable="false" className="absolute select-none opacity-95 animate-rotate-cw" style={{ top: "67%", left: "45%", width: "16%", animationDuration: "11s" }} />
            </div>
          </motion.div>
        </div>

        {/* ── IIITU PRESENTS & INCOMING ── */}
        <motion.div
          className="absolute inset-0 z-30 pointer-events-none"
          initial={false}
          animate={{ opacity: isAbout ? 0 : 1 }}
          transition={fastTransition}
        >
          {/* Pushed to edges and scaled text size */}
          <motion.p
            className="absolute left-[4vw] lg:left-[6vw] bottom-6 lg:bottom-8 font-dorsa text-[7.5vh] lg:text-[8vh] tracking-[0.02em] text-white/80 py-1"
            style={{ transform: "scaleY(1.35)", transformOrigin: "bottom left" }}
            initial={false}
            animate={{ x: isAbout ? "-50vw" : "0vw" }}
            transition={transitionConfig}
          >
            IIITU PRESENTS
          </motion.p>
          <motion.p
            className="absolute right-[4vw] lg:right-[6vw] bottom-6 lg:bottom-8 font-dorsa text-[7.5vh] lg:text-[8vh] tracking-[0.02em] text-white/80 py-1"
            style={{ transform: "scaleY(1.35)", transformOrigin: "bottom right" }}
            initial={false}
            animate={{ x: isAbout ? "50vw" : "0vw" }}
            transition={transitionConfig}
          >
            INCOMING
          </motion.p>
        </motion.div>

        {/* ==============================================================
            SHARED / MOVING LAYER
            ============================================================== */}

        {/* ── Mandala Background ── */}
        {/* The mandala sits behind the clock and shares its coordinates, so the
            About-state left moved from 10% to 4% in step with it. Left at 10%
            the pattern would no longer be centred on the clock. */}
        <motion.div
          className="absolute z-[5] w-[33vh] pointer-events-none select-none flex justify-center"
          initial={false}
          animate={{
            left: isMerchVertical ? "75%" : (isMerch ? "50%" : (isAbout ? "4%" : "50%")),
            x: isMerchVertical ? "0%" : (isMerch ? "-50%" : (isAbout ? "0%" : "-50%")),
            bottom: isMerchVertical ? "3vh" : (isAbout ? "2.5vh" : "-6vh")
          }}
          transition={transitionConfig}
        >
          <div className="absolute bottom-0 flex justify-center items-center pointer-events-none" style={{ transform: "translateY(50%)" }}>
            {/* min-w-[500px] removed: on a short laptop screen it forced the
                mandala wider than its 65vw budget, which is what pushed it out
                from under the clock and into the About text. 65vw with a max
                cap scales cleanly at every width. */}
            <img src={mandala} alt="" aria-hidden="true" draggable="false" className="w-[65vw] max-w-[900px] h-auto opacity-30 animate-rotate-ccw shrink-0" style={{ animationDuration: "35s" }} />
          </div>
        </motion.div>

        {/* ── Countdown Clock + Scroll CTA ──
            About state uses left:4% (was 10%) to sit closer to the left edge,
            under the About copy. The other states are unchanged: 50% + x:-50%
            centres it, and the merch-vertical state parks it at 75%. */}
        <motion.div
          className="absolute z-[40]"
          initial={false}
          animate={{
            left: isMerchVertical ? "75%" : (isMerch ? "50%" : (isAbout ? "6%" : "50%")),
            x: isMerchVertical ? "0%" : (isMerch ? "-50%" : (isAbout ? "0%" : "-50%")),
            bottom: isMerchVertical ? "2vh" : (isAbout ? "2.5vh" : "-6vh")
          }}
          transition={transitionConfig}
        >
          <div className={`flex flex-col items-center ${mounted ? "animate-slide-up" : "opacity-0"}`} style={{ animationDelay: "600ms", animationFillMode: "both" }}>
            <motion.div
              className="gradient-ring flex flex-col items-center justify-center rounded-[2.04vh] bg-black/10 shadow-[0_0_8px_7px_rgba(0,0,0,0.5)] z-10 overflow-hidden relative"
              initial={false}
              animate={{
                height: isMerchVertical ? "18vh" : (isAbout ? "15.6vh" : "22.5vh"),
                // Scaled up globally: 1.25x in normal states, 1.0x in About state
                scale: isAbout ? 1 : 1.25
              }}
              style={{ width: "33vh", padding: "1.8vh", transformOrigin: "bottom center" }}
              transition={transitionConfig}
            >

              {/* ── "MRIDANG IN" Title ── */}
              <motion.div
                initial={false}
                animate={{
                  opacity: isMerchVertical ? 1 : 0,
                  height: isMerchVertical ? "auto" : "0px",
                  marginBottom: isMerchVertical ? "1vh" : "0px"
                }}
                transition={{
                  duration: 0.5,
                  ease: "easeOut"
                }}
                className="w-full flex justify-center overflow-hidden"
              >
                <span className="font-serif text-white tracking-[0.3em] uppercase font-semibold flex gap-6" style={{ fontSize: "2.2vh", marginLeft: "0.4em" }}>
                  <span>MRIDANG</span>
                  <span>IN</span>
                </span>
              </motion.div>

              <motion.div
                className="flex items-center justify-center w-full h-[10.8vh] border border-white/20 rounded-[1.53vh] bg-black/30 shadow-[0_4px_5px_0_rgba(0,0,0,0.5)] select-none shrink-0"
                initial={false}
                animate={{
                  /* Keep the counter frame inside the outer ring's 1.8vh top
                     padding. -4.5vh pulled its border past that boundary. */
                  y: isAbout ? "0vh" : "-4vh"
                }}
                transition={transitionConfig}
              >
                <div className="flex items-baseline justify-center gap-x-[0.4vh]">
                  {COUNTDOWN_UNITS.map((unit, i) => (
                    <React.Fragment key={unit.label}>
                      <div className="flex flex-col items-center min-w-[4.9vh]">
                        <span className="font-imbue text-[6.6vh] leading-[1.1] text-white">{unit.value}</span>
                        <span className="font-imbue text-[2vh] leading-[1.2] text-white/70">{unit.label}</span>
                      </div>
                      {i < COUNTDOWN_UNITS.length - 1 && (
                        <span className="font-imbue text-[6.6vh] leading-[1.1] text-white/75 animate-colon-blink">:</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </motion.div>

              {/* Scroll CTA inside clock box (Hides when in Merch state) */}
              <motion.div
                initial={false}
                animate={{ opacity: (isAbout || isMerch) ? 0 : 1 }}
                transition={fastTransition}
                className="w-full h-[6.5vh] shrink-0 flex items-center justify-center absolute bottom-[5vh]"
              >
                <span className="font-dorsa text-[3.5vh] tracking-[0.25em] text-white/70 uppercase">
                  Scroll to Explore
                </span>
              </motion.div>
            </motion.div>
          </div>
        </motion.div>


        {/* ==============================================================
            ABOUT LAYER
            ============================================================== */}

        <motion.div
          className="absolute top-[14vh] left-[6vw] z-30"
          initial={false}
          animate={{
            opacity: aboutOnly ? 1 : 0,
            scale: isStarNight ? 0.6 : 1,
            x: aboutOnly ? "0px" : (isStarNight ? "0px" : "-50px"),
            rotate: 0,
            skewX: 0,
          }}
          transition={transitionConfig}
          style={{
            width: "42vw",
            maxWidth: "760px",
            pointerEvents: aboutOnly ? "auto" : "none",
            transformOrigin: "center center",
          }}
        >
          <div className="flex items-end gap-2">
            <img
              src={mrImg}
              alt="Mridang"
              className="w-auto shrink-0 object-contain"
              /* Was h-[90px] lg:h-[130px] — a step change at one breakpoint.
                 Tracking the heading's own size keeps the pair matched. */
              style={{ height: "clamp(56px, 8.5vw, 130px)" }}
            />
            <h2
              className="font-dorsa text-white leading-[0.7] tracking-widest uppercase"
              style={{
                fontSize: "clamp(48px, 8.5vw, 130px)",
                marginBottom: "clamp(-12px, -0.8vw, -6px)",
                transform: "scaleY(1.35)",
                transformOrigin: "bottom left",
              }}
            >
              INCOMING
            </h2>
          </div>
          {/* max-w-2xl removed: it fought the 42vw parent, so the copy stopped
              growing while the column kept going. The parent is the one width
              that should govern here. */}
          <p
            className="text-white/80 font-sans text-justify font-medium"
            style={{
              fontSize: "clamp(13px, 1.45vw, 26px)",
              lineHeight: 1.8,
              marginTop: "clamp(16px, 2.6vh, 40px)",
            }}
          >
            Mridang is a tradition with attitude problems. Music that hits, dance that goes
            hard, art that speaks, fashion that serves, stories that stick, and a whole lot of
            people bringing their own flavor to the mix. Mridang takes everything we love about
            our roots and gives it a fresh spin.
            {/* Block-level span rather than a second <p>, so it reads as one
                paragraph but occupies its own line. text-left overrides the
                parent's text-justify, which would otherwise stretch this single
                short line across the full column width. */}
            <span className="mt-3 block whitespace-nowrap text-left font-bold text-white">
              Old roots. New energy. Same soul. That&rsquo;s Mridang.
            </span>
          </p>
          <div
            className="flex flex-wrap items-center"
            style={{ gap: "clamp(12px, 1.6vw, 24px)", marginTop: "clamp(16px, 2.6vh, 40px)" }}
          >
            <Button variant="explore" onClick={() => navigate("/teams")}>EXPLORE</Button>
            <Button variant="register" onClick={() => navigate("/events")}>REGISTER</Button>
          </div>
        </motion.div>

        <motion.div
          className="absolute top-0 right-0 w-[50vw] h-screen z-30 pointer-events-none"
          initial={false}
          animate={{
            x: aboutOnly ? "0vw" : (isStarNight ? "0vw" : "100vw"),
            rotate: aboutOnly ? 0 : (isStarNight ? 0 : -20),
            opacity: aboutOnly ? 1 : 0,
            scale: isStarNight ? 0.6 : 1,
          }}
          transition={transitionConfig}
          style={{ transformOrigin: "center center" }}
        >
          {/* Same trap as the merch footer bar: the wrapper above is
              pointer-events-none, but this inner div re-enabled them
              unconditionally so the collage stayed hit-testable at opacity 0.
              It occupies the right half of the viewport at z-30, which is
              directly over the star-night EXPLORE button at right-[5%].

              Gated on aboutOnly so the collage is only interactive while the
              About state is actually showing — which is the only time its
              hover-to-desaturate does anything anyway. */}
          <div
            className="relative w-full h-full overflow-hidden"
            style={{ pointerEvents: aboutOnly ? "auto" : "none" }}
          >
            {/* ───────────── IMG 1 ───────────── */}
            <div className="absolute top-0 right-0 w-[24.3%] h-[12%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL1[0]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 2 ───────────── */}
            <div className="absolute left-[14.9%] top-[20.6%] w-[39%] h-[15.7%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL1[1]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 3 ───────────── */}
            <div className="absolute right-0 top-[13.8%] w-[42.5%] h-[22.5%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL2[0]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 4 ───────────── */}
            <div className="absolute left-0 top-[38.4%] w-[42.3%] h-[25.9%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL1[2]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 5 ───────────── */}
            <div className="absolute right-0 top-[38.4%] w-[53.7%] h-[25.9%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL2[1]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 6 ───────────── */}
            <div className="absolute left-[11.2%] top-[66.3%] w-[49.2%] h-[17.5%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL1[3]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 7 ───────────── */}
            <div className="absolute right-0 top-[66.3%] w-[37%] h-[33.7%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL2[2]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
            {/* ───────────── IMG 8 ───────────── */}
            <div className="absolute left-[35.1%] top-[86%] w-[25.3%] h-[14%] overflow-hidden">
              <img src={COLLAGE_IMAGES_COL2[3]} alt="" decoding="async" className="w-full h-full object-cover grayscale hover:grayscale-0 transition-[filter] duration-300" />
            </div>
          </div>
        </motion.div>


        {/* ==============================================================
            STAR NIGHT LAYER
            ============================================================== */}

        <motion.div
          className="absolute inset-0 z-[35] flex flex-col items-center justify-start pointer-events-none"
          initial={false}
          animate={{
            opacity: starNightOnly ? 1 : 0,
            scale: isStarNight ? 1 : 0.1,
            x: isMerch ? "-100vw" : "0vw",
          }}
          transition={transitionConfig}
          style={{ pointerEvents: starNightOnly ? "auto" : "none", transformOrigin: "center center" }}
        >
          {/* Carousel Container.
              marginTop is the single knob for the whole star-night block —
              carousel, title and copy all sit inside it, so lowering this lifts
              the group together. Reduced from 24vh. */}
          <div className="relative w-full flex flex-col items-center" style={{ marginTop: "17vh" }}>
            {/* ── Image Carousel ──
                85vw wide, capped at 1200px, 55vh tall. This box is the
                positioning context every slide is placed against. */}
            <div className="relative w-[85vw] max-w-[1200px]" style={{ height: "55vh" }}>
              {/* ── Coverflow track ──
                Rewritten from three independent frames (a centre one that
                cross-faded via AnimatePresence, plus two static "peek" images
                that only ever re-pointed their src) into ONE track where every
                slide is a persistent element positioned by its distance from the
                active index.

                That's the fix for the transition. Before, the centre image was
                unmounted and a new one faded in, while the side images silently
                swapped their src — so nothing actually travelled between
                positions. Now each slide has a real x/scale/opacity for every
                offset, and changing carouselIndex re-targets all of them at
                once: the right slide glides into the centre while the centre
                slide simultaneously shrinks and slides out to the left, and the
                far slides fade in behind. One continuous, synchronised motion,
                and it works identically in reverse.

                Slides beyond ±1 are parked at the ±1 position with opacity 0,
                so an incoming slide emerges from behind its neighbour instead of
                flying in from off-screen. */}
              {STAR_NIGHT_SLIDES.map((slide, i) => {
                const offset = slideOffset(i);
                const isCentre = offset === 0;
                const isAdjacent = Math.abs(offset) === 1;
                /* Keep every motion wrapper mounted so the coverflow path stays
                   continuous, but only decode the visible slides plus one
                   hidden preload on either side. */
                const shouldRenderImage = Math.abs(offset) <= 2;
                /* Clamp to ±1 so distant slides stack at the edges rather than
                   animating across the whole viewport. */
                const clamped = Math.max(-1, Math.min(1, offset));

                return (
                  <motion.div
                    key={slide.title}
                    className={`absolute overflow-hidden ${isCentre ? "gradient-ring group cursor-pointer rounded-[16px]" : "rounded-[12px]"}`}
                    initial={false}
                    animate={{
                      /* A plain NUMBER, read as a percentage of the slide's own
                         width. Not a calc() string: framer-motion tweens numeric
                         x natively but cannot interpolate between two different
                         calc expressions, which would snap instead of glide.

                         The -50% centring is handled by marginLeft in `style`
                         below, so this value is purely the offset from centre:
                         0 for the active slide, ±78 for its neighbours. */
                      x: `${clamped * 78}%`,
                      scale: isCentre ? 1 : 0.74,
                      opacity: isCentre ? 1 : (isAdjacent ? 0.55 : 0),
                    }}
                    transition={carouselTransition}
                    style={{
                      left: "50%",
                      top: 0,
                      width: "42vw",
                      maxWidth: "600px",
                      height: "100%",
                      /* Half-width pull to centre the slide on left:50%.
                         Mirrors width's own clamp — 42vw capped at 600px — so
                         half of it is 21vw capped at 300px. max() is correct
                         here rather than min(): with negative numbers the
                         "smaller magnitude" value is the LARGER one, so max()
                         caps the pull at -300px once 21vw would exceed it. */
                      marginLeft: "max(-21vw, -300px)",
                      padding: isCentre ? "6px" : 0,
                      /* zIndex is NOT animated: framer-motion would interpolate
                         it through fractional values, and a slide passing
                         through z 2 mid-flight flickers above its neighbour.
                         Set directly, it switches cleanly. */
                      zIndex: isCentre ? 3 : 1,
                      pointerEvents: isCentre ? "auto" : "none",
                    }}
                  >
                    <div className={`relative h-full w-full overflow-hidden bg-black/20 ${isCentre ? "rounded-[12px]" : "rounded-[10px]"}`}>
                      {shouldRenderImage && (
                        <>
                          {/* Blurred backdrop for "contain" slides — fills the
                              letterbox strips with the artwork's own colours so the
                              frame reads full without cropping the painting. */}
                          {(slide.fit ?? "cover") === "contain" && (
                            <img
                              src={slide.src}
                              alt=""
                              aria-hidden="true"
                              draggable="false"
                              loading="lazy"
                              decoding="async"
                              className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
                            />
                          )}
                          <img
                            src={slide.src}
                            alt={isCentre ? slide.title : ""}
                            aria-hidden={isCentre ? undefined : true}
                            draggable="false"
                            loading={isCentre || isAdjacent ? "eager" : "lazy"}
                            decoding="async"
                            className="relative h-full w-full transition-[filter] duration-500 group-hover:grayscale"
                            style={{ objectFit: slide.fit ?? "cover" }}
                          />
                        </>
                      )}
                      {isCentre && slide.eventId && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-400 group-hover:opacity-100">
                          <button 
                            className="view-event-btn"
                            onClick={() => {
                              navigate(`/events?event=${slide.eventId}`);
                            }}
                          >
                            <span>View Event</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Left Arrow */}
              <button
                onClick={goPrev}
                className="carousel-arrow carousel-arrow-prev absolute left-[-4vw] top-1/2 z-10"
                aria-label="Previous slide"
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

              {/* Right Arrow */}
              {/* Right Arrow */}
              <button
                onClick={goNext}
                className="carousel-arrow carousel-arrow-next absolute right-[-4vw] top-1/2 z-10"
                aria-label="Next slide"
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

            {/* ── Title & Desc ──
                The title now tracks the carousel: it reads from
                STAR_NIGHT_SLIDES rather than being hard-coded to STAR-NIGHT,
                and cross-fades on carouselIndex so it swaps together with the
                photo.

                No "OUR EVENTS" label here — that heading is mobile-only, where
                the panel needs naming from the top. Desktop keeps just the
                per-slide title under the frame.

                The wrapper carries the marginTop and a fixed height, and the
                animated title is absolute inside it. Titles differ in length,
                and while this h2 is a single line at a fixed font-size, a long
                title could still wrap on a narrow window and shift the copy
                below on that slide only. Fixing the height rules that out.

                transform lives on the inner element, not the motion wrapper:
                framer-motion animates `transform` for the y offset, so a
                scaleY set on the same node would be overwritten mid-animation. */}
            <div
              className="relative w-full"
              /* marginTop trimmed from 3vh — this is the carousel-to-title gap
                 on desktop. The height stays put: it's sized to the h2's
                 clamp() font-size, not to this margin, so shrinking it would
                 clip a tall title rather than close the gap. */
              style={{ marginTop: "1vh", height: "clamp(52px, 9vh, 94px)" }}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={carouselIndex}
                  className="absolute inset-x-0 top-0"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.35, ease: "easeInOut" }}
                >
                  {/* tracking-[0.15em] removed — the inline letterSpacing of
                      0.08em always overrode it, so the class was dead and made
                      the real value hard to find. Mobile uses the same 0.08em. */}
                  <h2
                    className="font-dorsa text-white text-center uppercase select-none"
                    style={{ fontSize: "clamp(40px, 7vh, 72px)", transform: "scaleY(1.3)", transformOrigin: "top center", letterSpacing: "0.08em" }}
                  >
                    {STAR_NIGHT_SLIDES[carouselIndex].title}
                  </h2>
                </motion.div>
              </AnimatePresence>
            </div>
            <p
              className="text-white/70 font-sans text-center max-w-lg leading-[1.7] font-medium"
              style={{ fontSize: "clamp(14px, 1.6vh, 18px)", marginTop: "1.5vh", padding: "0 20px" }}
            >
              Events that bring people together and energy that refuses to sit still.
              Big moments, loud cheers, and a little bit of madness&mdash;just how we like it.
            </p>
          </div>

          {/* Vertically centred on the Mridang clock.

              The clock sits at bottom:-6vh in this state, and its ring is 22.5vh
              tall scaled 1.25 from a bottom-centre origin — so it occupies
              -6vh to 22.125vh, putting its centre at about 8vh from the bottom.

              The button is 35px tall (fixed by .btn-explore), so subtracting half
              of that from 8vh aligns the two centres rather than their edges. */}
          <motion.div
            className="absolute right-[5%] z-[40]"
            style={{ bottom: "calc(8vh - 17.5px)" }}
            initial={false}
            animate={{ opacity: starNightOnly ? 1 : 0 }}
            transition={fastTransition}
          >
            <Button variant="explore" onClick={() => navigate("/events")}>EXPLORE</Button>
          </motion.div>
        </motion.div>

        {/* ── Merch footer bar ──
            pointerEvents is tied to isMerchVertical instead of the hardcoded
            `pointer-events-auto` it had before.

            This bar is z-[38], full width and 22vh tall from the bottom edge, so
            it physically covers where the star-night EXPLORE button sits. It was
            invisible in that state (opacity 0) but STILL HIT-TESTABLE —
            opacity: 0 does not stop an element receiving pointer events, only
            visibility/display/pointer-events do. So every hover and click aimed
            at EXPLORE was being swallowed by this transparent bar, which is why
            the button felt dead on desktop.

            It worked on a phone because the mobile hero is a completely separate
            render tree (HeroSectionMobile) and never renders this layer. */}
        <motion.div
          className="absolute bottom-0 left-0 w-full h-[22vh] z-[38] bg-gradient-to-r from-[#5E0000] to-[#36070A]/0 flex items-center overflow-hidden"
          initial={false}
          animate={{
            opacity: isMerchVertical ? 1 : 0,
            y: isMerchVertical ? "0vh" : "5vh"
          }}
          transition={transitionConfig}
          style={{ pointerEvents: isMerchVertical ? "auto" : "none" }}
        >
          {/* Combined Logo Group (Mridang Logo + IIITU Logo - Always 1 unit on the left, slightly overlapping) */}
          <motion.div
            className="absolute left-[8vw] bottom-[6vh] z-10 flex items-center shrink-0 select-none"
            initial={false}
            animate={{
              opacity: isMerchVertical ? 1 : 0,
              scale: isMerchVertical ? 1 : 0.8
            }}
            transition={{
              duration: 0.6,
              delay: 0,
              ease: "easeOut"
            }}
          >
            <img
              src={mrImg}
              alt="Mridang"
              className="h-[9vh] lg:h-[15vh] w-auto object-contain z-10 relative"
              style={{ 
                filter: "drop-shadow(2px 0 2px rgba(0,0,0,0.9)) drop-shadow(4px 0 4px rgba(0,0,0,0.7))"
              }}
            />
          </motion.div>

          {/* ChatGPT Logo - Separate animation with footer text */}
          <motion.div
            className="absolute left-[6.7vw] bottom-[7vh] z-0 flex items-center shrink-0 select-none"
            initial={false}
            animate={{
              opacity: isMerchVertical ? 1 : 0,
              x: isMerchVertical ? 0 : -10
            }}
            transition={{
              duration: 0.8,
              delay: isMerchVertical ? 2 : 0,
              ease: "easeOut"
            }}
          >
            <div style={{ width: 'calc(9vh * 1.2)', height: '9vh' }}></div>
            <img
              src={iiituLogo}
              alt="IIIT Una"
              className="h-[7.5vh] lg:h-[12.5vh] w-auto object-contain -ml-[3.8vw] lg:-ml-[4.8vw] z-0"
            />
          </motion.div>

          {/* Content Wrapper - Text Centred in middle space */}
          <div
            className="w-full flex items-center justify-center h-full"
            style={{
              paddingLeft: "clamp(160px, 20vw, 240px)",
              paddingRight: "clamp(200px, 27vw, 320px)",
            }}
          >
            {/* Info columns (Slide in from Right) */}
            <motion.div
              className="flex items-start justify-center gap-[clamp(16px,3vw,44px)] lg:gap-[clamp(24px,4vw,60px)]"
              initial={false}
              animate={{
                opacity: isMerchVertical ? 1 : 0,
                x: isMerchVertical ? 0 : 60
              }}
              transition={{
                duration: 0.8,
                delay: isMerchVertical ? 2 : 0,
                ease: "easeOut"
              }}
            >
              {/* Column A: IIIT Una Info */}
              <div className="flex flex-col shrink-0">
                <div className="flex flex-col text-white font-serif leading-[1.3]" style={{ fontSize: "clamp(10px, 1.25vw, 14px)" }}>
                  <span className="font-bold">
                    Indian Institute of<br />
                    Information Technology Una<br />
                    Himachal Pradesh 177209
                  </span>
                  <span className="font-bold mt-[1vh]">Contacts</span>
                  <div className="flex flex-col text-white/80 font-sans font-light gap-[0.2vh]" style={{ fontSize: "clamp(9px, 1.1vw, 13px)" }}>
                    <a href="https://mail.google.com/mail/?view=cm&fs=1&to=mridang%40iiitu.ac.in" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">mridang@iiitu.ac.in</a>
                    <a href="https://www.iiitu.ac.in" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">www.iiitu.ac.in</a>
                  </div>
                </div>
              </div>

              {/* Column B: Navigations */}
              <div className="flex flex-col gap-[0.6vh] shrink-0">
                <span className="font-serif font-bold text-white mb-[0.2vh]" style={{ fontSize: "clamp(11px, 1.35vw, 15px)" }}>Navigations</span>
                {FOOTER_NAV_LINKS.map((link) => (
                  <a key={link.label} href={link.href} className="text-white/80 font-sans font-light hover:text-white transition-colors" style={{ fontSize: "clamp(9px, 1.1vw, 13px)" }}>
                    {link.label}
                  </a>
                ))}
              </div>

              {/* Column C: Socials */}
              <div className="flex flex-col gap-[0.8vh] shrink-0">
                <span className="font-serif font-bold text-white mb-[0.2vh]" style={{ fontSize: "clamp(11px, 1.35vw, 15px)" }}>Socials</span>

                {/* Instagram */}
                <a href="https://www.instagram.com/mridang_iiitu" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-white/80 font-sans font-light hover:text-white transition-colors" style={{ fontSize: "clamp(9px, 1.1vw, 13px)" }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                  </svg>
                  mridang.iiitu
                </a>

                {/* Mail/Website */}
                <a href="https://mridang.iiitu.ac.in" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-white/80 font-sans font-light hover:text-white transition-colors" style={{ fontSize: "clamp(9px, 1.1vw, 13px)" }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                    <polyline points="22,6 12,13 2,6"></polyline>
                  </svg>
                  mridang.iiitu.ac.in
                </a>

                {/* YouTube */}
                <a href="https://youtube.com/@mridangiiitu?si=O-ijH4ndTtcID6if" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-white/80 font-sans font-light hover:text-white transition-colors" style={{ fontSize: "clamp(9px, 1.1vw, 13px)" }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"></path>
                    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
                  </svg>
                  Mridang IIITU
                </a>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* ==============================================================
            MERCHANDISE LAYER
            ============================================================== */}

        <motion.div
          className="absolute inset-0 z-[36] flex items-center pointer-events-none"
          initial={false}
          animate={{
            x: isMerch ? "0vw" : "100vw",
            opacity: isMerch ? 1 : 0,
          }}
          transition={transitionConfig}
          style={{ pointerEvents: isMerch ? "auto" : "none" }}
        >
          {/* `layout` removed here too. Nothing in this subtree changes its box
              any more — the thumbnails moved to absolute positioning — so a
              layout animation had nothing left to do except risk re-introducing
              the scaleX/scaleY distortion on everything inside. */}
          <div
            className="w-full flex items-center justify-center gap-[6vw] px-[8%]"
            style={{ marginTop: "-4vh" }}
          >
            {/* ── Left: Product Image + Thumbnails ──
                `layout` removed from this column and from the image box below.
                Both boxes change shape when the strip flips axis, and a layout
                animation implements that as a scaleX/scaleY tween that every
                descendant inherits — including the thumbnails, which is what
                stretched them into rectangles on the way across. A plain CSS
                transition on flex-direction's effects is enough here, since the
                only thing that needs to move smoothly is the strip, and it now
                animates its own x/y. */}
            <div className="shrink-0">
              {/* Main product image. `relative` matters: it's the positioning
                  context the thumbnail strip anchors to, which is what lets the
                  strip travel from "below, centred" to "right, centred" as one
                  continuous move. */}
              <div ref={merchImageRef} className="relative shrink-0" style={{ width: "clamp(260px, 30vw, 400px)", height: "clamp(280px, 38vh, 440px)" }}>
                <AnimatePresence mode="wait">
                  <motion.img
                    key={merchProductIndex}
                    src={MERCH_PRODUCTS[merchProductIndex].src}
                    alt={MERCH_PRODUCTS[merchProductIndex].label}
                    className="w-full h-full object-contain select-none drop-shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
                    draggable="false"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.4, ease: "easeInOut" }}
                  />
                </AnimatePresence>

                {/* ── Thumbnail strip ──
                    Every thumbnail is ABSOLUTELY POSITIONED against the product
                    image box, and only x/y are animated. Nothing here is in
                    flex flow and nothing uses `layout`.

                    That's the whole trick, and it's why the earlier attempts
                    looked wrong:

                    1. `layout` animates a box change by tweening scaleX/scaleY.
                       The strip's box went from a wide row to a tall column, so
                       mid-flight everything inside was squashed on one axis and
                       stretched on the other — the rectangle the squares passed
                       through. The plain <img> in each button can't be
                       scale-corrected, so the artwork distorted too.

                    2. Switching the parent between flex-col and flex-row is not
                       animatable. flex-direction has no interpolation, so the
                       container SNAPPED to its new position and only then did
                       the thumbs tween. That is the "moves horizontally first,
                       then goes vertical" step.

                    With absolute positioning there is no reflow at all. Each
                    thumb has one start coordinate and one end coordinate, and
                    framer-motion interpolates both axes simultaneously — so a
                    thumb travelling from the row into the column moves
                    diagonally, on a single continuous path, at the same time as
                    every other thumb. The row visibly folds into the column.

                    Row:    laid out left-to-right, centred under the product.
                    Column: stacked bottom-to-top to the right of the product,
                            item 0 highest so the reading order is preserved. */}
                {(() => {
                  const THUMB = 60;
                  const GAP = 12;
                  const STEP = THUMB + GAP;
                  const COUNT = MERCH_PRODUCTS.length;
                  const LAST = COUNT - 1;
                  const SPAN = THUMB * COUNT + GAP * LAST;

                  /* The ROW position is the element's real CSS position, set
                     with calc() and needing no measurement — so the thumbnails
                     are always laid out and visible even before the observer has
                     reported, and even if it never fires.

                     x/y then animate the DELTA from that row slot to the column
                     slot. Deltas are plain numbers, which framer-motion can
                     tween, and both axes run off the same clock so each thumb
                     glides along one diagonal path rather than stepping sideways
                     and then down.

                     COL_GAP / COL_RISE are the only two knobs for where the
                     stack lands. COL_GAP pushes it further right of the image;
                     COL_RISE lifts it above vertical centre (negative = up).
                     Neither affects the row state. */
                  const COL_GAP = -25;
                  const COL_RISE = -15;

                  const rowLeft = (i) => (merchBox.width - SPAN) / 2 + i * STEP;
                  const rowTop = merchBox.height + 16;
                  const colLeft = merchBox.width + COL_GAP;
                  const colTop = (i) => (merchBox.height - SPAN) / 2 + COL_RISE + i * STEP;

                  return MERCH_PRODUCTS.map((product, i) => (
                    <motion.button
                      key={product.label}
                      onClick={() => setMerchProductIndex(i)}
                      className={`merch-thumb absolute overflow-hidden rounded-md ${i === merchProductIndex ? "merch-thumb-active" : "opacity-70 hover:opacity-100"}`}
                      /* Row slot in CSS, so it renders correctly with zero JS.
                         50%/100% resolve against the image box, which is this
                         element's positioning context. */
                      style={{
                        left: `calc(50% - ${SPAN / 2}px + ${i * STEP}px)`,
                        top: "calc(100% + 16px)",
                      }}
                      initial={false}
                      animate={{
                        x: isMerchVertical ? colLeft - rowLeft(i) : 0,
                        y: isMerchVertical ? colTop(LAST - i) - rowTop : 0,
                      }}
                      /* whileHover, not a CSS :hover transform — it composes
                         with the animated x/y instead of being overwritten by
                         the inline transform framer-motion writes. */
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.96 }}
                      transition={layoutTransition}
                    >
                      <img
                        src={product.src}
                        alt={product.label}
                        className="h-full w-full rounded-[6px] object-cover"
                      />
                    </motion.button>
                  ));
                })()}
              </div>
            </div>

            {/* ── Right: Title + Description + CTA ──
                `layout` removed here too: its box shifts when the left column
                changes shape, and the resulting scale tween was distorting this
                text the same way it distorted the thumbnails. */}
            <div className="flex flex-col max-w-lg">
              <div className="flex items-center gap-3 mb-6">
                <img src={mrImg} alt="Mridang" className="h-[50px] lg:h-[65px] w-auto object-contain" />
                <h2
                  className="font-dorsa text-white uppercase tracking-widest leading-[0.85]"
                  style={{ fontSize: "clamp(48px, 7vw, 90px)", transform: "scaleY(1.3)", transformOrigin: "bottom left" }}
                >
                  MERCHANDISE
                </h2>
              </div>
              <p
                className="text-white/80 font-sans text-justify leading-[1.8] font-medium"
                style={{ fontSize: "clamp(15px, 1.5vw, 20px)" }}
              >
                Merchandise that lets you wear the vibe, not just the logo. Pieces with a little
                tradition, a little attitude, and a whole lot of personality. Made to rep Mridang
                long after the music stops and the lights go down.
                {/* text-left overrides the parent's text-justify, which would
                    otherwise stretch this single short line across the whole
                    column. Same treatment as the About tagline. */}
                <span className="mt-3 block whitespace-nowrap text-left font-bold text-white">
                  Old roots. Fresh fits. Same soul.
                </span>
              </p>
              {/* A margin alone barely moves this. The parent row is
                  `items-center`, so growing this column just re-centres it and
                  the button ends up almost where it started — roughly half of
                  any margin added here is cancelled by the re-centring.

                  translateY is applied after layout, so the column's height
                  never changes and there is nothing for the centring to
                  compensate for. The button simply drops. This is the knob. */}
              <div className="mt-8" style={{ transform: "translateY(26px)" }}>
                <Button variant="explore" onClick={() => navigate("/merch")}>Shop Now</Button>
              </div>
            </div>

          </div>
        </motion.div>

      </div>
    </section>
  );
}