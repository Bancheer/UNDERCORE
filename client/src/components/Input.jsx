import { useId } from 'react';
import { Field } from './Field.jsx';
import fieldStyles from './Field.module.css';
import styles from './Input.module.css';

/** A text input. "suffix" is an optional button placed inside, on the right. */
export function Input({ label, error, suffix, ...inputProps }) {
  const id = useId();

  return (
    <Field id={id} label={label} error={error}>
      <span className={styles.wrapper}>
        <input
          id={id}
          className={fieldStyles.control}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
        />
        {suffix && <span className={styles.suffix}>{suffix}</span>}
      </span>
    </Field>
  );
}
