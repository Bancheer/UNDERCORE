import { useEffect, useRef, useState } from 'react';
import { SearchInput } from '../../components/SearchInput.jsx';

const DELAY_MS = 250;

/** Reports the text only after a short pause, not after every pressed key. */
export function DebouncedSearch({ value, onChange, ...inputProps }) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const timerRef = useRef(null);

  // The value was changed from outside, for example by "Clear filters".
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function handleChange(event) {
    const text = event.target.value;
    setDraft(text);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onChange(text), DELAY_MS);
  }

  return <SearchInput value={draft} onChange={handleChange} {...inputProps} />;
}
