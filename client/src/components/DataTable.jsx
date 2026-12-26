import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { Checkbox } from './Checkbox.jsx';
import styles from './DataTable.module.css';
import { SkeletonLoader } from './SkeletonLoader.jsx';

const NAME_WIDTH = { initial: 224, min: 160, max: 520, keyboardStep: 16 };

/**
 * A dense table for financial data. It only draws: sorting, filtering and pages
 * are decided by the parent, which later passes them to the server.
 *
 * columns:   [{ key, label, render(row), isNumeric, isSortable }]
 *            The first column names the row and stays visible while scrolling.
 * sort:      { key, order }
 * selection: { ids: Set, onChange(ids), getLabel(row) }, optional
 * totals: a row of sums shown under the table, optional
 * maxHeight: a CSS value, after it the rows scroll under the header, optional
 * renderActions(row): content of the last fixed column, optional
 */
export function DataTable({
  caption,
  columns,
  rows,
  sort,
  onSort,
  selection,
  totals,
  renderActions,
  isLoading,
  skeletonRowCount = 10,
  emptyState,
  maxHeight,
}) {
  const [nameWidth, setNameWidth] = useState(NAME_WIDTH.initial);

  if (rows?.length === 0) {
    return emptyState;
  }

  const [nameColumn, ...dataColumns] = columns;

  return (
    <div
      className={styles.scroller}
      style={{ maxHeight }}
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table
        className={styles.table}
        style={{ '--name-width': `${nameWidth}px` }}
        aria-busy={isLoading}
      >
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {selection && (
              <th className={`${styles.stickyLeft} ${styles.selectCell}`}>
                <SelectAll rows={rows ?? []} selection={selection} />
              </th>
            )}
            <HeaderCell
              column={nameColumn}
              sort={sort}
              onSort={onSort}
              className={`${styles.stickyLeft} ${styles.nameCell}`}
            >
              <ResizeHandle width={nameWidth} onChange={setNameWidth} />
            </HeaderCell>
            {dataColumns.map((column) => (
              <HeaderCell key={column.key} column={column} sort={sort} onSort={onSort} />
            ))}
            {renderActions && (
              <th className={styles.stickyRight}>
                <span className="visually-hidden">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows
            ? rows.map((row) => (
                <tr key={row.id} aria-selected={selection?.ids.has(row.id)}>
                  {selection && (
                    <td className={`${styles.stickyLeft} ${styles.selectCell}`}>
                      <Checkbox
                        label={`Select ${selection.getLabel(row)}`}
                        isLabelHidden
                        checked={selection.ids.has(row.id)}
                        onChange={() => selection.onChange(toggle(selection.ids, row.id))}
                      />
                    </td>
                  )}
                  <th scope="row" className={`${styles.stickyLeft} ${styles.nameCell}`}>
                    <div className={styles.name}>{nameColumn.render(row)}</div>
                  </th>
                  {dataColumns.map((column) => (
                    <td
                      key={column.key}
                      className={column.isNumeric ? styles.numeric : undefined}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                  {renderActions && (
                    <td className={styles.stickyRight}>{renderActions(row)}</td>
                  )}
                </tr>
              ))
            : Array.from({ length: skeletonRowCount }, (_, index) => (
                <tr key={index}>
                  {selection && <td className={styles.selectCell} />}
                  <th className={styles.nameCell}>
                    <SkeletonLoader width="70%" />
                  </th>
                  {dataColumns.map((column) => (
                    <td key={column.key}>
                      <SkeletonLoader />
                    </td>
                  ))}
                  {renderActions && <td />}
                </tr>
              ))}
        </tbody>
        {totals && rows && (
          <tfoot>
            <tr>
              <th scope="row" className={`${styles.stickyLeft} ${styles.nameCell}`}>
                Total
              </th>
              {dataColumns.map((column) => (
                <td
                  key={column.key}
                  className={column.isNumeric ? styles.numeric : undefined}
                >
                  {column.render(totals)}
                </td>
              ))}
              {renderActions && <td className={styles.stickyRight} />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** Returns a new Set: React notices a change only when it gets a new object. */
function toggle(ids, id) {
  const next = new Set(ids);
  if (!next.delete(id)) {
    next.add(id);
  }
  return next;
}

function SelectAll({ rows, selection }) {
  const selectedCount = rows.filter((row) => selection.ids.has(row.id)).length;
  const isEverySelected = rows.length > 0 && selectedCount === rows.length;

  function handleChange() {
    selection.onChange(new Set(isEverySelected ? [] : rows.map((row) => row.id)));
  }

  return (
    <Checkbox
      label="Select all rows on this page"
      isLabelHidden
      checked={isEverySelected}
      isMixed={selectedCount > 0 && !isEverySelected}
      onChange={handleChange}
    />
  );
}

function HeaderCell({ column, sort, onSort, className = '', children }) {
  const isSorted = sort?.key === column.key;
  const Arrow = isSorted && sort.order === 'asc' ? ArrowUp : ArrowDown;

  function handleSort() {
    // Numbers are more useful from the biggest one, texts from A to Z.
    const firstOrder = column.isNumeric ? 'desc' : 'asc';
    const oppositeOrder = sort?.order === 'asc' ? 'desc' : 'asc';
    onSort({ key: column.key, order: isSorted ? oppositeOrder : firstOrder });
  }

  return (
    <th
      scope="col"
      className={`${className} ${column.isNumeric ? styles.numeric : ''}`}
      aria-sort={
        isSorted ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined
      }
    >
      {column.isSortable && onSort ? (
        <button type="button" className={styles.sortButton} onClick={handleSort}>
          {column.label}
          <Arrow
            className={isSorted ? styles.sortArrow : styles.sortArrowIdle}
            size={12}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      ) : (
        column.label
      )}
      {children}
    </th>
  );
}

/** Drag it with the mouse, or focus it and press the left and right arrow keys. */
function ResizeHandle({ width, onChange }) {
  function resize(nextWidth) {
    onChange(Math.min(NAME_WIDTH.max, Math.max(NAME_WIDTH.min, nextWidth)));
  }

  function handlePointerDown(event) {
    const startX = event.clientX;
    const handle = event.currentTarget;
    const handleMove = (moveEvent) => resize(width + moveEvent.clientX - startX);

    // The handle keeps receiving events even when the pointer leaves it.
    handle.setPointerCapture(event.pointerId);
    handle.addEventListener('pointermove', handleMove);
    handle.addEventListener(
      'lostpointercapture',
      () => handle.removeEventListener('pointermove', handleMove),
      { once: true },
    );
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowLeft') resize(width - NAME_WIDTH.keyboardStep);
    if (event.key === 'ArrowRight') resize(width + NAME_WIDTH.keyboardStep);
  }

  return (
    <span
      className={styles.resizeHandle}
      role="separator"
      aria-orientation="vertical"
      aria-label="Width of the first column"
      aria-valuenow={width}
      aria-valuemin={NAME_WIDTH.min}
      aria-valuemax={NAME_WIDTH.max}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
    />
  );
}
