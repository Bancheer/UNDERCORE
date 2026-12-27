import { Link } from 'react-router';
import styles from './NotFoundPage.module.css';

export function ForbiddenPage() {
  return (
    <>
      <title>No access | UNDERCORE</title>
      <h1>No access</h1>
      <p className={styles.text}>
        Only administrators can open this page. <Link to="/">Go to Overview</Link>
      </p>
    </>
  );
}
