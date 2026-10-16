/** Pace-note detector constants. Metres and degrees, matching SPEC §4–§6. */

export const RESAMPLE_M = 5;
export const BEARING_WINDOW_M = 15;
export const CORNER_WINDOW_M = 40;
export const OPEN_DEG = 12;
export const CLOSE_PEAK_RATIO = 0.6;
export const MIN_SPAN_M = 15;
export const MIN_ANGLE_DEG = 1;
export const OPEN_CONSISTENT_SAMPLES = 3;
export const DIRECTION_CONSISTENCY_MIN = 0.75;
export const S_CURVE_WINDOW_M = 20;

export const CHAIN_INTO_M = 25;
export const CHAIN_THEN_M = 60;

export const TIGHTENS_RATIO = 0.75;
export const OPENS_RATIO = 1.33;
export const ENTRY_EXIT_FRACTION = 0.4;

export const LONG_ARC_M = 120;
export const SHORT_ARC_M = 25;

export const STRAIGHT_MIN_M = 400;
export const STRAIGHT_MAX_TURN_DEG = 8;

export const HAIRPIN_RADIUS_M = 20;
export const HAIRPIN_ANGLE_DEG = 120;
/** Wide bends flatter than this are not a note. Matches the 12° open gate. */
export const GRADE6_MIN_ANGLE_DEG = 12;

export const JUNCTION_NEAR_M = 100;
export const NOTE_MIN_SEPARATION_M = 30;

export const SCRIPT_MAX_WORDS = 12;
export const SCRIPT_MAX_NOTES = 3;

/** Same-direction bends the 40 m window misses. Matches OPEN_DEG. */
export const GENTLE_MIN_ANGLE_DEG = 12;
/**
 * Per-sample heading change that still belongs to a grade 5–6 sweeper.
 * A 0.35° gate hides bends wider than about 800 m radius.
 */
export const GENTLE_STEP_DEG = 0.08;
/** Quiet 5 m samples that end a sweeper. 12 samples is 60 m of straight. */
export const GENTLE_GAP_SAMPLES = 12;
export const CURVATURE_EPS = 1e-7;

/** Shape smooth. The 100 m ascent window would flatten a crest. */
export const HILL_SMOOTH_M = 30;
/** Rise and fall measured on this shoulder. */
export const CREST_SIDE_M = 40;
/** Both shoulders must clear this or it is a roller, not a crest. */
export const CREST_RELIEF_M = 3;
export const CREST_MERGE_M = 45;
/** A crest this close before entry belongs to that corner. */
export const CREST_LEAD_M = 60;
/** Sustained descent: at or steeper than −5% … */
export const DESCENT_SLOPE = -0.05;
/** … for at least this long … */
export const DESCENT_MIN_M = 80;
/** … and at least this much height lost. */
export const DESCENT_DROP_M = 5;
/** A short easing does not split one descent into two. */
export const DESCENT_GAP_M = 25;
