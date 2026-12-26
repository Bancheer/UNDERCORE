import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { Checkbox } from '../../components/Checkbox.jsx';
import { IconButton } from '../../components/IconButton.jsx';
import { Input } from '../../components/Input.jsx';
import { DEMO_ACCOUNT, login } from '../../services/authService.js';
import { LoginArtwork } from './LoginArtwork.jsx';
import styles from './LoginPage.module.css';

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
  const navigate = useNavigate();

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

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await login(form);
      navigate('/');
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

          <div className={styles.demo}>
            <p className={styles.demoLabel}>Data source / Demo</p>
            <p>This build has no real accounts and shows synthetic data.</p>
            <Button variant="secondary" onClick={fillDemoAccount}>
              Fill in demo account
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
