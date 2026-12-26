import { Link } from 'react-router';
import styles from './NotFoundPage.module.css';

export function NotFoundPage() {
  return (
    <>
      <title>Page not found | UNDERCORE</title>
      <h1>Page not found</h1>
      <p className={styles.text}>
        This address does not exist. <Link to="/">Go to Overview</Link>
      </p>
    </>
  );
}
