import { asset, placement } from "../assets";
import { Art, box, centred, delay, u } from "../layout";

/*
 * Section 09, the closing balcony (artboard 6, y 1960–2993, plus the sign-off): coconut
 * palms behind a bead-embroidered Portuguese balcony where the couple embrace, the azulejo
 * plaque on its roof carrying the monogram (live text, so it is always the couple's own),
 * "Save the Date" between the corbels, then the couple's names and their closing words.
 *
 * Motion: the balcony rises in slowly, the monogram appears once it has settled, the
 * palms sway (and drift with the scroll). The lanterns are painted into the balcony
 * artwork (no separate layer), so they stay still.
 */

const ORIGIN = 1960;

export function Finale({ monogram, dateLine, coupleLine, closing, fullNames }: { monogram: string; dateLine?: string; coupleLine: string; closing?: string; fullNames: string }) {
  const palm = asset("finale-coconut-palm");
  const balcony = asset("finale-portuguese-balcony-couple");
  const plaque = asset("finale-monogram-plaque");
  const plaqueAt = placement(plaque);
  const [a, b] = monogram.split(/\s*&\s*/);
  const height = 1235;

  return (
    <section data-section="finale" className="pt3-sec pt3-finale" aria-labelledby="pt3-finale-title" style={{ height: u(height) }} data-ambient-scope>
      <div data-reveal-group>
        {(["left", "right"] as const).map((role) => (
          <div key={role} className="pt3-parallax pt3-parallax--palm">
            <Art asset={palm} at={placement(palm, role)} origin={ORIGIN} className={`pt3-palm pt3-palm--${role}`} data-reveal="fade" style={delay(150)} />
          </div>
        ))}
        <h2 id="pt3-finale-title" className="pt3-italic pt3-finale__title" style={centred(360, 50, 460)} data-reveal="rise">
          See you there!
        </h2>
        <Art asset={balcony} at={placement(balcony)} origin={ORIGIN} className="pt3-balcony" data-reveal="balcony" style={delay(250)} alt={balcony.description} />
        <div className="pt3-monogram" style={{ ...box(plaqueAt.x, plaqueAt.y - ORIGIN, plaqueAt.w, plaqueAt.h), ...delay(1300) }} data-reveal="monogram" role="img" aria-label={`Monogram ${monogram}`}>
          <Art asset={plaque} at={{ ...plaqueAt, x: 0, y: 0 }} />
          <span className="pt3-italic pt3-monogram__a" aria-hidden="true">
            {a}
          </span>
          <span className="pt3-italic pt3-monogram__amp" aria-hidden="true">
            &amp;
          </span>
          <span className="pt3-italic pt3-monogram__b" aria-hidden="true">
            {b}
          </span>
        </div>
        {dateLine && (
          <p className="pt3-finale__save" style={{ ...centred(360, 848, 420), ...delay(900) }} data-reveal="rise">
            <span className="pt3-italic pt3-finale__save-label">Save the Date</span>
            <span className="pt3-plain pt3-finale__save-date">{dateLine}</span>
          </p>
        )}
      </div>

      <div className="pt3-finale__signoff" style={centred(360, 985, 600)} data-reveal-group>
        <p className="pt3-italic pt3-finale__couple" data-reveal="rise">
          {coupleLine}
        </p>
        {closing && (
          <p className="pt3-italic pt3-finale__closing" data-reveal="rise" style={delay(150)}>
            {closing}
          </p>
        )}
        <p className="pt3-plain pt3-finale__names" data-reveal="rise" style={delay(260)}>
          {fullNames}
        </p>
      </div>
    </section>
  );
}
