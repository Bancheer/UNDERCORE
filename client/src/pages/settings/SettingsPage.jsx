import { Button } from '../../components/Button.jsx';
import { Checkbox } from '../../components/Checkbox.jsx';
import { DetailList } from '../../components/DetailList.jsx';
import { Input } from '../../components/Input.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { Select } from '../../components/Select.jsx';
import { SkeletonLoader } from '../../components/SkeletonLoader.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useForm } from '../../hooks/useForm.js';
import { useNotify } from '../../hooks/useNotify.js';
import { usePreferences } from '../../hooks/usePreferences.js';
import { useRequest } from '../../hooks/useRequest.js';
import { getSettings, saveAlerts } from '../../services/adminService.js';
import { changePassword, updateProfile } from '../../services/authService.js';
import { DATE_PRESETS } from '../../utils/dateRange.js';
import styles from './SettingsPage.module.css';

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', repeatedPassword: '' };
const MIN_PASSWORD_LENGTH = 12;
const ALERT_RULES = [
  { name: 'negativeProfit', label: 'A campaign lost money yesterday' },
  { name: 'budgetExceeded', label: 'A campaign exceeded its daily budget' },
  { name: 'lowRoi', label: 'ROI of a campaign is below the threshold' },
  { name: 'syncResult', label: 'Scheduled synchronization broke or works again' },
];

export function SettingsPage() {
  const { data: settings, error } = useRequest(getSettings);

  return (
    <>
      <PageHeader label="10 // Preferences" title="Settings" />
      {error && <LoadError error={error} />}
      {!error && !settings && <SkeletonLoader height="24rem" />}
      {settings && (
        <PanelGrid>
          <PanelCell span={6}>
            <ProfilePanel />
          </PanelCell>
          <PanelCell span={6}>
            <PasswordPanel />
          </PanelCell>
          <PanelCell span={6}>
            <AlertsPanel alerts={settings.alerts} />
          </PanelCell>
          <PanelCell span={6}>
            <DisplayPanel />
          </PanelCell>
        </PanelGrid>
      )}
    </>
  );
}

function SettingsForm({ form, submitLabel, children }) {
  return (
    <form className={styles.form} onSubmit={form.handleSubmit} noValidate>
      {children}
      {form.submitError && (
        <p className={styles.error} role="alert">
          {form.submitError}.
        </p>
      )}
      <Button type="submit" disabled={form.isSaving}>
        {submitLabel}
      </Button>
    </form>
  );
}

function ProfilePanel() {
  const { user, setUser } = useAuth();
  const notify = useNotify();
  const form = useForm({
    initialValues: { fullName: user.fullName },
    validate: ({ fullName }) =>
      fullName.trim().length < 2 ? { fullName: 'Enter at least 2 characters' } : {},
    save: async (values) => {
      setUser(await updateProfile(values));
      notify('Profile saved');
    },
  });

  return (
    <Panel label="01" title="Profile">
      <SettingsForm form={form} submitLabel="Save profile">
        <Input
          label="Full name"
          autoComplete="name"
          maxLength={80}
          {...form.bind('fullName')}
        />
        <Input label="Email" value={user.email} disabled readOnly />
      </SettingsForm>
    </Panel>
  );
}

function validatePasswords({ currentPassword, newPassword, repeatedPassword }) {
  const errors = {};

  if (!currentPassword) errors.currentPassword = 'Enter the current password';
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (newPassword !== repeatedPassword) {
    errors.repeatedPassword = 'The passwords are different';
  }
  return errors;
}

function PasswordPanel() {
  const notify = useNotify();
  const form = useForm({
    initialValues: EMPTY_PASSWORDS,
    validate: validatePasswords,
    save: async (values) => {
      await changePassword(values);
      form.setValues(EMPTY_PASSWORDS);
      notify('Password changed. Other devices are signed out');
    },
  });

  return (
    <Panel label="02" title="Password">
      <SettingsForm form={form} submitLabel="Change password">
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          {...form.bind('currentPassword')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          {...form.bind('newPassword')}
        />
        <Input
          label="Repeat the new password"
          type="password"
          autoComplete="new-password"
          {...form.bind('repeatedPassword')}
        />
      </SettingsForm>
    </Panel>
  );
}

function AlertsPanel({ alerts }) {
  const { refresh } = useDataRefresh();
  const notify = useNotify();
  const form = useForm({
    initialValues: { ...alerts, minRoi: String(alerts.minRoi) },
    validate: ({ minRoi }) =>
      /^-?\d{1,3}$/.test(minRoi)
        ? {}
        : { minRoi: 'Enter a whole number from -999 to 999' },
    save: async (values) => {
      await saveAlerts(values);
      notify('Notification rules saved');
      refresh();
    },
  });

  return (
    <Panel label="03" title="Notification rules">
      <SettingsForm form={form} submitLabel="Save rules">
        {ALERT_RULES.map(({ name, label }) => (
          <Checkbox
            key={name}
            label={label}
            checked={form.values[name]}
            onChange={(event) =>
              form.setValues({ ...form.values, [name]: event.target.checked })
            }
          />
        ))}
        <Input
          label="ROI threshold, %"
          disabled={!form.values.lowRoi}
          {...form.bind('minRoi')}
        />
      </SettingsForm>
    </Panel>
  );
}

/** Browsers name zones differently, so the saved one may be missing from their list. */
function getTimeZoneOptions(savedZone) {
  const zones = new Set(['UTC', savedZone, ...Intl.supportedValuesOf('timeZone')]);
  return [...zones].map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }));
}

/** Every choice is saved at once, so there is no Save button. */
function DisplayPanel() {
  const { preferences, savePreferences } = usePreferences();

  return (
    <Panel label="04" title="Display">
      <div className={styles.form}>
        <Select
          label="Theme"
          options={[
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
          ]}
          value={preferences.theme}
          onChange={(event) => savePreferences({ theme: event.target.value })}
        />
        <Select
          label="Overview opens with"
          options={DATE_PRESETS}
          value={preferences.defaultDateRange}
          onChange={(event) => savePreferences({ defaultDateRange: event.target.value })}
        />
        <Select
          label="Time zone of events"
          options={getTimeZoneOptions(preferences.timezone)}
          value={preferences.timezone}
          onChange={(event) => savePreferences({ timezone: event.target.value })}
        />
      </div>
      <DetailList
        items={[
          { label: 'Days of statistics', value: 'UTC' },
          { label: 'Currency', value: 'USD' },
        ]}
      />
    </Panel>
  );
}
