import { formatSignedMoney, formatSignedPercent } from '../utils/format.js';
import { SignedValue } from './SignedValue.jsx';

/** The number of a notification. Its meaning depends on the type. */
export function NotificationValue({ item }) {
  if (item.value === null) {
    return null;
  }
  if (item.type === 'negative_profit') {
    return <SignedValue value={item.value} format={formatSignedMoney} />;
  }
  // A budget excess is neither a gain nor a loss, so it has no color.
  return item.type === 'low_roi'
    ? formatSignedPercent(item.value)
    : formatSignedMoney(item.value);
}
