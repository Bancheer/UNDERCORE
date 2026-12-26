import { useId } from 'react';
import { Field } from './Field.jsx';
import fieldStyles from './Field.module.css';
import styles from './Textarea.module.css';

export function Textarea({ label, error, ...textareaProps }) {
  const id = useId();

  return (
    <Field id={id} label={label} error={error}>
      <textarea
        id={id}
        className={`${fieldStyles.control} ${styles.textarea}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...textareaProps}
      />
    </Field>
  );
}
