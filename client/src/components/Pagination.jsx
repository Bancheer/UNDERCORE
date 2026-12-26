import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatInteger } from '../utils/format.js';
import { IconButton } from './IconButton.jsx';
import styles from './Pagination.module.css';

export function Pagination({ page, limit, total, onChange }) {
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav className={styles.pagination} aria-label="Pages">
      <span>
        {formatInteger(first)}–{formatInteger(last)} of {formatInteger(total)}
      </span>
      <span className={styles.controls}>
        <IconButton
          icon={ChevronLeft}
          label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        />
        Page {page} / {pageCount}
        <IconButton
          icon={ChevronRight}
          label="Next page"
          disabled={page >= pageCount}
          onClick={() => onChange(page + 1)}
        />
      </span>
    </nav>
  );
}
