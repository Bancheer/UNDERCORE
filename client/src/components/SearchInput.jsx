import { Search } from 'lucide-react';
import { useId } from 'react';
import { Field } from './Field.jsx';
import fieldStyles from './Field.module.css';
import styles from './SearchInput.module.css';

/** shortcut: a hint such as "Ctrl K". The parent component handles the keys. */
export function SearchInput({ label, shortcut, ...inputProps }) {
  const id = useId();

  return (
    <Field id={id} label={label} isLabelHidden>
      <span className={styles.wrapper}>
        <Search className={styles.icon} size={14} strokeWidth={1.5} aria-hidden="true" />
        <input
          id={id}
          type="search"
          autoComplete="off"
          className={`${fieldStyles.control} ${styles.input}`}
          {...inputProps}
        />
        {shortcut && (
          <kbd className={styles.shortcut} aria-hidden="true">
            {shortcut}
          </kbd>
        )}
      </span>
    </Field>
  );
}
