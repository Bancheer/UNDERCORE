import { Panel } from '../../components/Panel.jsx';
import { SignedValue } from '../../components/SignedValue.jsx';
import { SkeletonLoader } from '../../components/SkeletonLoader.jsx';
import { formatMoney, formatPercent, formatSignedPercent } from '../../utils/format.js';
import styles from './SourcePanel.module.css';

/** Where the money goes: share of spend and ROI for every traffic source. */
export function SourcePanel({ sources, fallback }) {
  const rows = sources ?? Array.from({ length: 6 }, (_, index) => ({ id: index }));
  // The longest bar fills the whole row, the others are drawn in proportion to it.
  const biggestShare = Math.max(...rows.map((row) => row.spendShare ?? 0));

  return (
    <Panel label="03" title="Traffic sources">
      {fallback ?? (
        <table className={styles.table} aria-busy={!sources}>
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Spend</th>
              <th scope="col">Share</th>
              <th scope="col">ROI</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) =>
              sources ? (
                <tr key={row.id}>
                  <th scope="row">
                    {row.name}
                    <span
                      className={styles.bar}
                      style={{ '--share': row.spendShare / biggestShare }}
                      aria-hidden="true"
                    />
                  </th>
                  <td>{formatMoney(row.spend)}</td>
                  <td>{formatPercent(row.spendShare)}</td>
                  <td>
                    <SignedValue value={row.roi} format={formatSignedPercent} />
                  </td>
                </tr>
              ) : (
                <tr key={row.id}>
                  <td colSpan={4}>
                    <SkeletonLoader />
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
