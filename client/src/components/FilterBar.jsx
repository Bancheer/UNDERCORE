import { Button } from './Button.jsx';
import styles from './FilterBar.module.css';

/** One row of filters. onClear is passed only when there is something to clear. */
export function FilterBar({ children, onClear }) {
  return (
    <div className={styles.bar} role="group" aria-label="Filters">
      {children}
      {onClear && (
        <Button variant="secondary" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
