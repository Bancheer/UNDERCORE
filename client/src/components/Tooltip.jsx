import { useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './Tooltip.module.css';

/**
 * Shows a short text next to its child on hover and on keyboard focus.
 * The child must have its own accessible name, the tooltip only repeats it.
 * side: "bottom" or "right".
 */
export function Tooltip({ text, side = 'bottom', disabled = false, children }) {
  const [position, setPosition] = useState(null);

  function show(event) {
    const rect = event.currentTarget.firstElementChild.getBoundingClientRect();
    setPosition(
      side === 'right'
        ? { left: rect.right + 8, top: rect.top + rect.height / 2 }
        : { left: rect.left + rect.width / 2, top: rect.bottom + 6 },
    );
  }

  function hide() {
    setPosition(null);
  }

  return (
    <span
      className={styles.anchor}
      onPointerEnter={(event) => event.pointerType === 'mouse' && show(event)}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(event) => event.target.matches(':focus-visible') && show(event)}
      onBlur={hide}
    >
      {children}
      {/* The portal moves the text to <body>, where no scrolling panel can cut it. */}
      {position &&
        !disabled &&
        createPortal(
          <span
            className={`${styles.tooltip} ${styles[side]}`}
            style={position}
            aria-hidden="true"
          >
            {text}
          </span>,
          document.body,
        )}
    </span>
  );
}
