import { Checkbox } from '../../components/Checkbox.jsx';
import { FormModal, WideField } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { Select } from '../../components/Select.jsx';
import { PROVIDERS } from '../../constants/integrations.js';
import { useForm } from '../../hooks/useForm.js';
import { saveIntegration } from '../../services/adminService.js';
import { SYNC_INTERVALS } from './syncIntervals.js';

function validateIntegration({ chatId }) {
  return chatId && !/^-?\d{1,20}$/.test(chatId)
    ? { chatId: 'Enter a numeric chat ID' }
    : {};
}

/** Only public settings. Keys and tokens live in the environment of the server. */
export function IntegrationFormModal({ integration, onSaved, onClose }) {
  const isTelegram = integration.provider === 'telegram';
  const { name } = PROVIDERS[integration.provider];
  const form = useForm({
    initialValues: {
      isEnabled: integration.isEnabled,
      chatId: integration.config.chatId ?? '',
      syncIntervalMinutes: String(integration.syncIntervalMinutes ?? ''),
    },
    validate: validateIntegration,
    save: async ({ isEnabled, chatId, syncIntervalMinutes }) => {
      await saveIntegration(integration.id, {
        isEnabled,
        ...(isTelegram
          ? { chatId }
          : { syncIntervalMinutes: Number(syncIntervalMinutes) }),
      });
      onSaved(`Saved: ${name}`);
    },
  });

  return (
    <FormModal
      label={name}
      title="Configure"
      submitLabel="Save changes"
      form={form}
      onClose={onClose}
    >
      <WideField>
        <Checkbox
          label={isTelegram ? 'Send messages to the chat' : 'Synchronize by schedule'}
          checked={form.values.isEnabled}
          onChange={(event) =>
            form.setValues({ ...form.values, isEnabled: event.target.checked })
          }
        />
      </WideField>
      {isTelegram ? (
        <WideField>
          <Input label="Chat ID" inputMode="numeric" {...form.bind('chatId')} />
        </WideField>
      ) : (
        <Select
          label="Frequency"
          options={SYNC_INTERVALS}
          {...form.bind('syncIntervalMinutes')}
        />
      )}
      <WideField>
        Addresses, keys and tokens are set in the server environment. This page never
        shows them.
      </WideField>
    </FormModal>
  );
}
