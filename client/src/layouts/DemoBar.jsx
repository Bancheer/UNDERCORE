import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDataRefresh } from '../hooks/useDataRefresh.js';
import { useNotify } from '../hooks/useNotify.js';
import styles from './DemoBar.module.css';

const OTHER_ROLE = {
  admin: { role: 'media_buyer', label: 'View as media buyer' },
  media_buyer: { role: 'admin', label: 'View as administrator' },
};

/** Tells a visitor of the demo what they see and lets them compare the two roles. */
export function DemoBar({ user }) {
  const { signInToDemo } = useAuth();
  const { refresh } = useDataRefresh();
  const notify = useNotify();
  const navigate = useNavigate();
  const [isSwitching, setIsSwitching] = useState(false);
  const { role, label } = OTHER_ROLE[user.role];

  async function switchRole() {
    setIsSwitching(true);
    try {
      await signInToDemo(role);
      navigate('/'); // the current page may be closed for the other role
      refresh();
    } catch (error) {
      notify(error.message, 'error');
    }
    setIsSwitching(false);
  }

  return (
    <aside className={styles.bar} aria-label="Demo">
      <p>
        <strong className={styles.label}>Demo</strong>
        Made-up data, view only. Changes are not saved.
      </p>
      <Button variant="secondary" disabled={isSwitching} onClick={switchRole}>
        {label}
      </Button>
    </aside>
  );
}
