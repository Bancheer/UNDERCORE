import { Fragment, useState } from 'react';
import { Button } from './Button.jsx';
import styles from './FilterBar.module.css';

/** One row of filters. onClear is passed only when there is something to clear. */
export function FilterBar({ children, onClear }) {
  // A new key creates the filters again. Without it a search text that was typed a moment
  // ago, and is not sent yet, would appear after the filters had been cleared.
  const [clearCount, setClearCount] = useState(0);

  function handleClear() {
    setClearCount(clearCount + 1);
    onClear();
  }

  return (
    <div className={styles.bar} role="group" aria-label="Filters">
      <Fragment key={clearCount}>{children}</Fragment>
      {onClear && (
        <Button variant="secondary" onClick={handleClear}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
