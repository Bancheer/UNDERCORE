import { Link } from 'react-router';
import styles from './NotFoundPage.module.css';

export function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p className={styles.text}>
        This address does not exist. <Link to="/">Go to system status</Link>
      </p>
    </>
  );
}
