import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { IconButton } from './IconButton.jsx';
import styles from './Modal.module.css';

/**
 * A window above the page. Render it only while it should be open.
 * The <dialog> element keeps the focus inside, blocks the page behind it and
 * returns the focus to the previous element after closing.
 */
export function Modal({ title, label, onClose, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby={titleId}
      // The browser fires "cancel" on Escape. React decides whether to close.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className={styles.header}>
        <div>
          {label && <p className="tech-label">{label}</p>}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
        </div>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </header>
      {children}
    </dialog>
  );
}

export function ModalBody({ children }) {
  return <div className={styles.body}>{children}</div>;
}

export function ModalActions({ children }) {
  return <footer className={styles.actions}>{children}</footer>;
}
