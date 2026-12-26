import { Dropdown } from './Dropdown.jsx';
import styles from './Menu.module.css';

const KEY_STEPS = { ArrowDown: 1, ArrowUp: -1 };

/** Arrow keys move the focus between items and jump from the last to the first. */
function handleArrowKeys(event) {
  const items = [...event.currentTarget.querySelectorAll('button')];
  const step = KEY_STEPS[event.key];

  if (step) {
    event.preventDefault();
    const nextIndex = items.indexOf(document.activeElement) + step;
    items[(nextIndex + items.length) % items.length].focus();
  }
}

/**
 * A list of actions in a dropdown.
 * items: [{ label, icon, onSelect, isDanger }]
 */
export function Menu({ label, items, header, renderTrigger, align = 'end' }) {
  return (
    <Dropdown label={label} align={align} renderTrigger={renderTrigger}>
      {(close) => (
        <>
          {header && <div className={styles.header}>{header}</div>}
          <ul className={styles.list} onKeyDown={handleArrowKeys}>
            {items.map(({ label: itemLabel, icon: Icon, onSelect, isDanger }) => (
              <li key={itemLabel}>
                <button
                  type="button"
                  className={`${styles.item} ${isDanger ? styles.danger : ''}`}
                  onClick={() => {
                    close();
                    onSelect();
                  }}
                >
                  <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
                  {itemLabel}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dropdown>
  );
}
