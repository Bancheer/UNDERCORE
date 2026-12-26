import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { Field } from './Field.jsx';
import fieldStyles from './Field.module.css';
import styles from './Select.module.css';

/**
 * The browser's own <select>: keyboard control and phone support come for free.
 * options: [{ value, label }]. placeholder adds a first option with an empty value.
 */
export function Select({
  label,
  options,
  placeholder,
  error,
  isLabelHidden,
  ...selectProps
}) {
  const id = useId();
  const isFilterActive = isLabelHidden && Boolean(selectProps.value);

  return (
    <Field id={id} label={label} error={error} isLabelHidden={isLabelHidden}>
      <span className={styles.wrapper}>
        <select
          id={id}
          className={`${fieldStyles.control} ${styles.select} ${isFilterActive ? styles.active : ''}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...selectProps}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className={styles.icon}
          size={14}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </span>
    </Field>
  );
}
