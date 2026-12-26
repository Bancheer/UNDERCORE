import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './Dropdown.module.css';

/**
 * A panel that opens under a button.
 * renderTrigger(props): returns the button. Spread the props on it.
 * children(close): returns the content of the panel.
 * align: which edge of the button the panel follows, "start" or "end".
 */
export function Dropdown({ label, renderTrigger, align = 'start', children }) {
  // While the panel is open: { trigger: the button element, position: CSS values }
  const [opened, setOpened] = useState(null);
  const panelRef = useRef(null);
  const isOpen = opened !== null;

  function open(event) {
    const trigger = event.currentTarget;
    const rect = trigger.getBoundingClientRect();
    const hasRoomBelow = window.innerHeight - rect.bottom > 280 || rect.top < 280;

    const position = {
      ...(align === 'end'
        ? { right: document.documentElement.clientWidth - rect.right }
        : { left: rect.left }),
      ...(hasRoomBelow
        ? { top: rect.bottom + 4 }
        : { bottom: window.innerHeight - rect.top + 4 }),
    };
    setOpened({ trigger, position });
  }

  function close() {
    setOpened(null);
    opened.trigger.focus();
  }

  const closeOnOutsideEvent = useEffectEvent((event) => {
    const isInside =
      panelRef.current?.contains(event.target) || opened.trigger.contains(event.target);

    if (!isInside) {
      setOpened(null);
    }
  });

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const getFocusable = 'button:enabled, a[href], input:enabled';
    panelRef.current?.querySelector(getFocusable)?.focus();

    // "true" also catches events of inner elements that do not bubble, like scroll.
    document.addEventListener('pointerdown', closeOnOutsideEvent, true);
    document.addEventListener('scroll', closeOnOutsideEvent, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideEvent, true);
      document.removeEventListener('scroll', closeOnOutsideEvent, true);
    };
  }, [isOpen]);

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  }

  function handleBlur(event) {
    // Focus moved to another element of the page: the panel is no longer needed.
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      setOpened(null);
    }
  }

  return (
    <>
      {renderTrigger({
        'aria-haspopup': 'dialog',
        'aria-expanded': isOpen,
        onClick: isOpen ? close : open,
      })}
      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            className={styles.panel}
            style={opened.position}
            role="dialog"
            aria-label={label}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}
