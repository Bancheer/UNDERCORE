import styles from './Button.module.css';

/** variant: "primary" (orange), "secondary" (steel border) or "danger" (red). */
export function Button({ variant = 'primary', type = 'button', ...buttonProps }) {
  return (
    <button
      type={type}
      className={`${styles.button} ${styles[variant]}`}
      {...buttonProps}
    />
  );
}
