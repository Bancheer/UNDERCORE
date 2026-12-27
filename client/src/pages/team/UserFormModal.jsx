import { FormModal, WideField } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { Select } from '../../components/Select.jsx';
import { USER_ROLES } from '../../constants/users.js';
import { useForm } from '../../hooks/useForm.js';
import { saveUser } from '../../services/adminService.js';

function validateUser({ fullName, email }) {
  const errors = {};
  const { length } = fullName.trim();

  if (length < 2 || length > 80) {
    errors.fullName = 'Enter a name from 2 to 80 characters';
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    errors.email = 'Enter an email such as name@company.com';
  }
  return errors;
}

/** Creates an account, or edits one when "user" is given. */
export function UserFormModal({ user, onSaved, onClose }) {
  const form = useForm({
    initialValues: {
      fullName: user?.name ?? '',
      email: user?.email ?? '',
      role: user?.role ?? 'media_buyer',
    },
    validate: validateUser,
    save: async (values) => {
      await saveUser(user?.id, values);
      onSaved(`Saved: ${values.fullName}`);
    },
  });

  return (
    <FormModal
      title={user ? 'Edit user' : 'Create user'}
      submitLabel={user ? 'Save changes' : 'Create user'}
      form={form}
      onClose={onClose}
    >
      <WideField>
        <Input label="Full name" autoComplete="off" {...form.bind('fullName')} />
      </WideField>
      <Input label="Email" type="email" autoComplete="off" {...form.bind('email')} />
      <Select label="Role" options={USER_ROLES} {...form.bind('role')} />
      {!user && (
        <WideField>
          This page still works with demo data, so the new user cannot sign in yet.
        </WideField>
      )}
    </FormModal>
  );
}
