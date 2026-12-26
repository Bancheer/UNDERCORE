import styles from './SignedValue.module.css';

/** Colors a financial result by its sign. The text already contains + or -. */
export function SignedValue({ value, format }) {
  const number = Number(value ?? 0);
  const tone = number > 0 ? styles.positive : number < 0 ? styles.negative : '';

  return <span className={tone}>{format(value)}</span>;
}
