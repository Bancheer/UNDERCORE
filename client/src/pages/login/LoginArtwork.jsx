import styles from './LoginArtwork.module.css';

/** The two parts of the logo from Logo.jsx, 17 times bigger. */
const LEFT_PART = 'M238 230h153v289h110.5l-153 153H238z';
const RIGHT_PART = 'M527 332l153-102v442H391l136-136z';

/**
 * The left half of the login page. The drawing is the UNDERCORE mark enlarged into
 * a technical plan: outline, hatching, dot matrix, ticks and registration marks.
 */
export function LoginArtwork() {
  return (
    <section className={styles.artwork}>
      <Blueprint />
      <div className={styles.brand}>
        <p className={styles.wordmark}>UNDERCORE</p>
        <p className="tech-label">By Underdog</p>
      </div>
      <div className={styles.message}>
        <p className={styles.headline}>
          Performance
          <br />
          under control.
        </p>
        <p className={styles.text}>
          Advertising intelligence.
          <br />
          Campaign management.
          <br />
          Performance analytics.
        </p>
      </div>
    </section>
  );
}

function Blueprint() {
  return (
    <svg
      className={styles.blueprint}
      viewBox="0 0 800 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern id="login-grid" width="80" height="80" patternUnits="userSpaceOnUse">
          <path d="M80 0H0V80" className={styles.gridLine} />
        </pattern>
        <pattern id="login-dots" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="2.5" height="2.5" className={styles.dot} />
        </pattern>
        <pattern
          id="login-hatch"
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="1.5" height="10" className={styles.dot} />
        </pattern>
        <clipPath id="login-right-part">
          <path d={RIGHT_PART} />
        </clipPath>
      </defs>

      <rect width="800" height="900" fill="url(#login-grid)" />

      <path className={styles.markPart} d={LEFT_PART} />
      <path fill="url(#login-hatch)" d={LEFT_PART} />
      <path className={styles.markPart} d={RIGHT_PART} />
      <path fill="url(#login-dots)" d={RIGHT_PART} />

      {/* Orange stripes follow the diagonal cut and get thinner, like racing marks. */}
      <g clipPath="url(#login-right-part)">
        <path className={styles.stripe} strokeWidth="60" d="M105 1000 1105 0" />
        <path className={styles.stripe} strokeWidth="36" d="M196 1000 1196 0" />
        <path className={styles.stripe} strokeWidth="20" d="M258 1000 1258 0" />
        <path className={styles.stripe} strokeWidth="8" d="M301 1000 1301 0" />
      </g>

      {/* Center lines and the measurement scale under the mark. */}
      <path className={styles.guide} d="M80 230h680M80 672h680M238 190v540M680 190v540" />
      <path className={styles.ticks} d="M238 700h443" />

      {/* Registration marks at the corners of the plan. */}
      {[
        [238, 230],
        [680, 230],
        [238, 672],
        [680, 672],
      ].map(([x, y]) => (
        <path
          key={`${x}-${y}`}
          className={styles.cross}
          d={`M${x - 12} ${y}h24M${x} ${y - 12}v24`}
        />
      ))}
    </svg>
  );
}
