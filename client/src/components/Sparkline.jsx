import styles from './Sparkline.module.css';

const WIDTH = 100;
const HEIGHT = 24;

/** A tiny line without axes: it shows the shape of the period, not exact values. */
export function Sparkline({ values }) {
  const numbers = values.filter((value) => value !== null).map(Number);

  if (numbers.length < 2) {
    return null;
  }

  const min = Math.min(...numbers);
  const spread = Math.max(...numbers) - min || 1;
  const points = numbers.map((number, index) => {
    const x = (index / (numbers.length - 1)) * WIDTH;
    const y = HEIGHT - 1 - ((number - min) / spread) * (HEIGHT - 2);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  return (
    <svg
      className={styles.sparkline}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline points={points.join(' ')} />
    </svg>
  );
}
