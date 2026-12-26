import styles from './Field.module.css';

/** Label above a control and an error message below it. */
export function Field({ id, label, error, isLabelHidden = false, children }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={isLabelHidden ? 'visually-hidden' : styles.label}>
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
