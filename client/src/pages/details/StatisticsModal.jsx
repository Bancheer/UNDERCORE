import { FormModal } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { useForm } from '../../hooks/useForm.js';
import { addStatistics, updateStatistics } from '../../services/campaignService.js';
import { addDays, getToday } from '../../utils/dates.js';
import { formatDate } from '../../utils/format.js';
import { validateStatistics } from './validateStatistics.js';

/** The server accepts manual data only for this many days, today included. */
const MANUAL_DAYS = 90;

/** Adds the numbers of one day, or edits them when "row" is given. */
export function StatisticsModal({ campaignId, row, onSaved, onClose }) {
  const form = useForm({
    initialValues: {
      date: row?.date ?? getToday(),
      impressions: String(row?.impressions ?? ''),
      clicks: String(row?.clicks ?? ''),
      conversions: String(row?.conversions ?? ''),
      spend: row?.spend ?? '',
      revenue: row?.revenue ?? '',
    },
    validate: validateStatistics,
    save: async (values) => {
      if (row) {
        await updateStatistics(row.id, values);
      } else {
        await addStatistics(campaignId, values);
      }
      onSaved(`Saved statistics for ${formatDate(values.date)}`);
    },
  });
  const { bind } = form;

  return (
    <FormModal
      label="Manual data replaces imported data"
      title={row ? 'Edit statistics' : 'Add statistics'}
      submitLabel="Save statistics"
      form={form}
      onClose={onClose}
    >
      <Input
        label="Date, UTC"
        type="date"
        min={addDays(getToday(), 1 - MANUAL_DAYS)}
        max={getToday()}
        disabled={Boolean(row)}
        {...bind('date')}
      />
      <Input label="Impressions" inputMode="numeric" {...bind('impressions')} />
      <Input label="Clicks" inputMode="numeric" {...bind('clicks')} />
      <Input label="Conversions" inputMode="numeric" {...bind('conversions')} />
      <Input label="Spend, USD" inputMode="decimal" {...bind('spend')} />
      <Input label="Revenue, USD" inputMode="decimal" {...bind('revenue')} />
    </FormModal>
  );
}
