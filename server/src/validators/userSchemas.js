import { z } from 'zod';
import { text } from './common.js';

const MIN_PASSWORD_LENGTH = 12;
/** bcrypt ignores everything after byte 72. A Cyrillic letter takes two bytes. */
const MAX_PASSWORD_BYTES = 72;

const role = z.enum(['admin', 'media_buyer']);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Enter an email such as name@company.com'));

/** Not trimmed: a space is a normal character of a password. */
const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
  .refine(
    (value) => Buffer.byteLength(value) <= MAX_PASSWORD_BYTES,
    'Use a shorter password',
  )
  .refine((value) => !value.includes('\0'), 'Contains a forbidden character');

/** The rules for new passwords are not checked here: old passwords must keep working. */
const currentPassword = z.string().min(1).max(200);

export const loginBody = z.strictObject({
  email,
  password: currentPassword,
  remember: z.boolean().default(false),
});

export const demoLoginBody = z.strictObject({ role });

export const changePasswordBody = z
  .strictObject({ currentPassword, newPassword })
  .refine((body) => body.newPassword !== body.currentPassword, {
    path: ['newPassword'],
    message: 'The new password must be different',
  });

const fullName = text(2, 80);

export const updateProfileBody = z.strictObject({ fullName });

const userFields = z.strictObject({
  fullName,
  email,
  role,
  password: newPassword,
});

export const createUserBody = userFields;

export const updateUserBody = userFields
  .extend({ isActive: z.boolean() })
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, 'Send at least one field');
