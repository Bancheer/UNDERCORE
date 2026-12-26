import styles from './Button.module.css';

/** variant: "primary" (orange) or "secondary" (steel border). */
export function Button({ variant = 'primary', type = 'button', ...buttonProps }) {
  return (
    <button
      type={type}
      className={`${styles.button} ${styles[variant]}`}
      {...buttonProps}
    />
  );
}
