import { asset, placement } from "../assets";
import { CountdownClock } from "../CountdownClock";
import { Art, centred, delay, u } from "../layout";

/*
 * Section 04, the countdown in the ornate beaded frame (artboard 5, y 380–775).
 * The clock is a client island (CountdownClock); the frame, its white panel and the
 * heading are server-rendered.
 */

const ORIGIN = 380;
const HEIGHT = 395;

export function Countdown({ target, dayEnds }: { target: string; dayEnds: string }) {
  const frame = asset("countdown-blue-beaded-frame");
  const panel = asset("countdown-frame-panel");
  return (
    <section data-section="countdown" className="pt3-sec pt3-countdown" aria-labelledby="pt3-countdown-title" style={{ height: u(HEIGHT) }}>
      <div data-reveal-group>
        <Art asset={panel} at={placement(panel)} origin={ORIGIN} data-reveal="fade" />
        <Art asset={frame} at={placement(frame)} origin={ORIGIN} data-reveal="frame" />
        <h2 id="pt3-countdown-title" className="pt3-italic pt3-countdown__title" style={{ ...centred(360, 120, 460), ...delay(260) }} data-reveal="rise">
          Counting the days…
        </h2>
      </div>
      <CountdownClock target={target} dayEnds={dayEnds} />
    </section>
  );
}
