import { CalendarDays, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
  DATE_PRESETS,
  getFirstAvailableDay,
  getRangeError,
  resolveDateRange,
} from '../utils/dateRange.js';
import { getToday } from '../utils/dates.js';
import { formatDateRange } from '../utils/format.js';
import { Button } from './Button.jsx';
import styles from './DateRangePicker.module.css';
import { Dropdown } from './Dropdown.jsx';
import { Input } from './Input.jsx';

/** value: { range, from, to }. from and to are used only when range is "custom". */
export function DateRangePicker({ value, onChange }) {
  const dates = resolveDateRange(value);
  const preset = DATE_PRESETS.find((item) => item.value === value.range);

  return (
    <Dropdown
      label="Date range"
      align="end"
      renderTrigger={(triggerProps) => (
        <button type="button" className={styles.trigger} {...triggerProps}>
          <CalendarDays size={14} strokeWidth={1.5} aria-hidden="true" />
          <span className={styles.preset}>{preset?.label ?? 'Custom'}</span>
          <span className={styles.dates}>{formatDateRange(dates)}</span>
          <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}
    >
      {(close) => (
        <div className={styles.panel}>
          <ul className={styles.presets}>
            {DATE_PRESETS.map((item) => (
              <li key={item.value}>
                <button
                  type="button"
                  className={styles.option}
                  aria-pressed={item.value === value.range}
                  onClick={() => {
                    onChange({ range: item.value, from: '', to: '' });
                    close();
                  }}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
          <CustomRange
            initialDates={dates}
            onApply={(custom) => {
              onChange({ range: 'custom', ...custom });
              close();
            }}
          />
        </div>
      )}
    </Dropdown>
  );
}

function CustomRange({ initialDates, onApply }) {
  const [draft, setDraft] = useState(initialDates);
  const error = getRangeError(draft);
  const limits = { min: getFirstAvailableDay(), max: getToday() };

  function handleSubmit(event) {
    event.preventDefault();
    if (!error) {
      onApply(draft);
    }
  }

  return (
    <form className={styles.custom} onSubmit={handleSubmit} noValidate>
      <p className="tech-label">Custom range / UTC</p>
      <Input
        label="From"
        type="date"
        value={draft.from}
        {...limits}
        onChange={(event) => setDraft({ ...draft, from: event.target.value })}
      />
      <Input
        label="To"
        type="date"
        value={draft.to}
        {...limits}
        error={error}
        onChange={(event) => setDraft({ ...draft, to: event.target.value })}
      />
      <Button type="submit" disabled={error !== null}>
        Apply range
      </Button>
    </form>
  );
}
