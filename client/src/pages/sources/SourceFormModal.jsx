import { FormModal, WideField } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { useForm } from '../../hooks/useForm.js';
import { saveSource } from '../../services/adminService.js';

function validateSource({ name }) {
  const { length } = name.trim();
  return length < 2 || length > 50
    ? { name: 'Enter a name from 2 to 50 characters' }
    : {};
}

/** Creates a traffic source, or renames one when "source" is given. */
export function SourceFormModal({ source, onSaved, onClose }) {
  const form = useForm({
    initialValues: { name: source?.name ?? '' },
    validate: validateSource,
    save: async (values) => {
      await saveSource(source?.id, values);
      onSaved(`Saved: ${values.name}`);
    },
  });

  return (
    <FormModal
      title={source ? 'Edit source' : 'Create source'}
      submitLabel={source ? 'Save changes' : 'Create source'}
      form={form}
      onClose={onClose}
    >
      <WideField>
        <Input label="Source name" {...form.bind('name')} />
      </WideField>
    </FormModal>
  );
}
