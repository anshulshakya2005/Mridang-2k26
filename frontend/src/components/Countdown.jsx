import { useCountdown } from "../hooks/useCountdown";

/*
 * Previously counted down to "now + 45 days", which moved every time
 * the page loaded. It now shares useCountdown() with the hero and the
 * footer, so all three read from the single FEST_START constant and
 * can never disagree.
 */
export default function Countdown() {
  const blocks = useCountdown();

  return (
    <div className="countdown" id="countdown-timer">
      {blocks.map((b, i) => (
        <div key={b.label} style={{ display: "flex", alignItems: "center" }}>
          <div className="countdown__block">
            <span className="countdown__number">{b.value}</span>
            <span className="countdown__label">{b.label}</span>
          </div>
          {i < blocks.length - 1 && <span className="countdown__sep">:</span>}
        </div>
      ))}
    </div>
  );
}
