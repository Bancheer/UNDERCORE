import styles from './SkeletonLoader.module.css';

/** A placeholder with the size of the content that is still loading. */
export function SkeletonLoader({ width = '100%', height = '0.75rem' }) {
  return (
    <span className={styles.skeleton} style={{ width, height }} aria-hidden="true" />
  );
}
