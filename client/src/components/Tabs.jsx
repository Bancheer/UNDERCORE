import styles from './Tabs.module.css';

/**
 * Quick filters. Only one can be active at a time.
 * options: [{ value, label, count }]
 */
export function Tabs({ label, options, value, onChange }) {
  return (
    <div className={styles.tabs} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.tab}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && (
            <span className={styles.count}>{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
