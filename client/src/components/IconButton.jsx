import styles from './IconButton.module.css';
import { Tooltip } from './Tooltip.jsx';

/** A square button with an icon only. The label is required: it is the tooltip too. */
export function IconButton({ icon: Icon, label, ...buttonProps }) {
  return (
    <Tooltip text={label}>
      <button type="button" className={styles.button} aria-label={label} {...buttonProps}>
        <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}
