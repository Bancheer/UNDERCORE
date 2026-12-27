import { FormModal, WideField } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { Select } from '../../components/Select.jsx';
import { USER_ROLES } from '../../constants/users.js';
import { useForm } from '../../hooks/useForm.js';
import { saveUser } from '../../services/adminService.js';

const MIN_PASSWORD_LENGTH = 12;

function validateUser({ fullName, email, password }, isNew) {
  const errors = {};
  const { length } = fullName.trim();

  if (length < 2 || length > 80) {
    errors.fullName = 'Enter a name from 2 to 80 characters';
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    errors.email = 'Enter an email such as name@company.com';
  }
  if ((isNew || password) && password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return errors;
}

/** Creates an account, or edits one when "user" is given. */
export function UserFormModal({ user, onSaved, onClose }) {
  const form = useForm({
    initialValues: {
      fullName: user?.fullName ?? '',
      email: user?.email ?? '',
      role: user?.role ?? 'media_buyer',
      password: '',
    },
    validate: (values) => validateUser(values, !user),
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
      <WideField>
        <Input
          label={user ? 'New password, optional' : 'First password'}
          type="password"
          autoComplete="new-password"
          {...form.bind('password')}
        />
      </WideField>
      <WideField>
        {user
          ? 'A new password signs the user out on every device.'
          : 'Give the password to the user in person. They can change it in Settings.'}
      </WideField>
    </FormModal>
  );
}
