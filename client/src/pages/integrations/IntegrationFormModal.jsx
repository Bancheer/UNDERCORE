import { FormModal, WideField } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { Select } from '../../components/Select.jsx';
import { useForm } from '../../hooks/useForm.js';
import { saveIntegrationConfig } from '../../services/adminService.js';
import { SYNC_INTERVALS } from './syncIntervals.js';

function validateConfig(config) {
  const errors = {};

  if (config.address && URL.parse(config.address)?.protocol !== 'https:') {
    errors.address = 'Enter an address that starts with https://';
  }
  if (config.chatId && !/^-?\d+$/.test(config.chatId)) {
    errors.chatId = 'Enter a numeric chat ID';
  }
  return errors;
}

/** Only public settings. Keys and tokens live in the environment of the server. */
export function IntegrationFormModal({ integration, onSaved, onClose }) {
  const form = useForm({
    initialValues: integration.config,
    validate: validateConfig,
    save: async (values) => {
      await saveIntegrationConfig(integration.id, values);
      onSaved(`Saved: ${integration.name}`);
    },
  });
  const has = (name) => name in integration.config;

  return (
    <FormModal
      label={integration.name}
      title="Configure"
      submitLabel="Save changes"
      form={form}
      onClose={onClose}
    >
      {has('address') && (
        <WideField>
          <Input
            label="Tracker address"
            placeholder="https://tracker.example.com"
            {...form.bind('address')}
          />
        </WideField>
      )}
      {has('chatId') && (
        <WideField>
          <Input label="Chat ID" inputMode="numeric" {...form.bind('chatId')} />
        </WideField>
      )}
      {has('interval') && (
        <Select
          label="Synchronization"
          options={SYNC_INTERVALS}
          {...form.bind('interval')}
        />
      )}
      <WideField>
        API keys and tokens are set in the server environment. This page never shows them.
      </WideField>
    </FormModal>
  );
}
