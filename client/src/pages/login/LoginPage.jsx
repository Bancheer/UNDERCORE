import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { Checkbox } from '../../components/Checkbox.jsx';
import { IconButton } from '../../components/IconButton.jsx';
import { Input } from '../../components/Input.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRequest } from '../../hooks/useRequest.js';
import { getDemoStatus } from '../../services/authService.js';
import { LoginArtwork } from './LoginArtwork.jsx';
import styles from './LoginPage.module.css';

/**
 * The account created by "npm run db:seed". Vite replaces import.meta.env.DEV with false
 * in a production build, and the button together with the password disappears from it.
 */
const DEMO_ACCOUNT = import.meta.env.DEV
  ? { email: 'demo@undercore.example', password: 'underdemo' }
  : null;

function validate({ email, password }) {
  const errors = {};

  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    errors.email = 'Enter an email such as name@company.com';
  }
  if (!password) {
    errors.password = 'Enter your password';
  }
  return errors;
}

export function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '', remember: false });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { status, isExpired, signIn, signInToDemo } = useAuth();
  // An error only means that there are no demo buttons, the form works without them
  const { data: demo } = useRequest(getDemoStatus);
  const location = useLocation();

  // Also works after a successful login: the status changes, and this page is left
  if (status === 'signedIn') {
    return <Navigate to={location.state?.from ?? '/'} replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: undefined });
    setSubmitError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const nextErrors = validate(form);
    setErrors(nextErrors);

    const firstInvalidName = Object.keys(nextErrors)[0];
    if (firstInvalidName) {
      formElement.elements[firstInvalidName].focus();
      return;
    }

    await submit(() => signIn(form));
  }

  async function submit(enter) {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await enter();
    } catch (error) {
      setSubmitError(error.message);
      setIsSubmitting(false);
    }
  }

  function fillDemoAccount() {
    setForm({ ...form, ...DEMO_ACCOUNT });
    setErrors({});
    setSubmitError(null);
  }

  return (
    <div className={styles.page}>
      <title>Sign in | UNDERCORE</title>
      <LoginArtwork />

      <main className={styles.panel}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div>
            <p className="tech-label">Access // Internal platform</p>
            <h1 className={styles.title}>Sign in</h1>
          </div>

          {isExpired && !submitError && (
            <p className={styles.notice} role="status">
              Your session has ended. Sign in again.
            </p>
          )}
          {submitError && (
            <p className={styles.submitError} role="alert">
              {submitError}
            </p>
          )}

          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            value={form.email}
            error={errors.email}
            onChange={handleChange}
          />
          <Input
            label="Password"
            name="password"
            type={isPasswordVisible ? 'text' : 'password'}
            autoComplete="current-password"
            value={form.password}
            error={errors.password}
            onChange={handleChange}
            suffix={
              <IconButton
                icon={isPasswordVisible ? EyeOff : Eye}
                label={isPasswordVisible ? 'Hide password' : 'Show password'}
                onClick={() => setIsPasswordVisible(!isPasswordVisible)}
              />
            }
          />
          <Checkbox
            label="Remember me"
            checked={form.remember}
            onChange={(event) => setForm({ ...form, remember: event.target.checked })}
          />
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in' : 'Sign in'}
          </Button>

          {demo?.isAvailable && (
            <div className={styles.demo}>
              <p className={styles.demoLabel}>Live demo</p>
              <p>No password needed. The data is made up and view only.</p>
              <div className={styles.demoButtons}>
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => submit(() => signInToDemo('admin'))}
                >
                  View as administrator
                </Button>
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => submit(() => signInToDemo('media_buyer'))}
                >
                  View as media buyer
                </Button>
              </div>
            </div>
          )}

          {DEMO_ACCOUNT && (
            <div className={styles.demo}>
              <p className={styles.demoLabel}>Local development</p>
              <p>The demo account exists after the command npm run db:seed.</p>
              <Button variant="secondary" onClick={fillDemoAccount}>
                Fill in demo account
              </Button>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
