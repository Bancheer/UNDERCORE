import styles from './Checkbox.module.css';

/**
 * isMixed: some rows are selected, but not all. HTML has no attribute for this
 * state, so it is set on the DOM element directly.
 */
export function Checkbox({
  label,
  isLabelHidden = false,
  isMixed = false,
  ...inputProps
}) {
  return (
    <label className={styles.checkbox}>
      <input
        type="checkbox"
        className={styles.input}
        ref={(element) => {
          if (element) {
            element.indeterminate = isMixed;
          }
        }}
        {...inputProps}
      />
      <span className={isLabelHidden ? 'visually-hidden' : undefined}>{label}</span>
    </label>
  );
}
