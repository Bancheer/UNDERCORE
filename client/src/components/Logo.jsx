/**
 * The UNDERCORE mark: the letter U cut by a diagonal, like a racing stripe.
 * The left part follows the text color, the right part is always orange.
 */
export function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M3 3h9v17h6.5l-9 9H3z" />
      <path fill="var(--accent-primary)" d="M20 9l9-6v26H12l8-8z" />
    </svg>
  );
}
