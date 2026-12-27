import bcrypt from 'bcrypt';

/** Every next number doubles the work: ours, and that of someone who guesses passwords. */
const BCRYPT_COST = 12;

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

let fakeHashPromise;

/**
 * Compares a password with the hash of a user. The user may not exist: then a hash that
 * fits no password is checked. Otherwise an unknown email would be answered faster, and
 * the time of the answer would reveal which emails are registered.
 */
export async function isPasswordCorrect(password, passwordHash) {
  fakeHashPromise ??= hashPassword(crypto.randomUUID());
  const fakeHash = await fakeHashPromise;
  const isCorrect = await bcrypt.compare(password, passwordHash ?? fakeHash);

  return passwordHash !== undefined && isCorrect;
}
