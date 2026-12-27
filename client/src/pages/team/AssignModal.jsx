import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Checkbox } from '../../components/Checkbox.jsx';
import { Modal, ModalActions, ModalBody } from '../../components/Modal.jsx';
import { DebouncedSearch } from '../../components/DebouncedSearch.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { listCampaigns } from '../../services/campaignService.js';
import styles from './AssignModal.module.css';

/** The biggest page that the API returns. */
const MAX_ROWS = 100;

/** Moves campaigns of other buyers to this user. onAssign(ids) saves the choice. */
export function AssignModal({ user, onAssign, onClose }) {
  const [search, setSearch] = useState('');
  const { data: result, error } = useRequest(listCampaigns, {
    search,
    sort: 'name',
    order: 'asc',
    limit: MAX_ROWS,
  });
  const [selectedIds, setSelectedIds] = useState([]);

  // Archived campaigns are here too: otherwise a person who left would keep them forever
  const campaigns = (result?.data ?? []).filter(
    (item) => item.assignedUser.id !== user.id,
  );

  function toggle(id) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <Modal label={user.fullName} title="Assign campaigns" onClose={onClose}>
      <ModalBody>
        <DebouncedSearch
          label="Search campaigns"
          placeholder="Name or ID"
          value={search}
          onChange={setSearch}
        />
        <ul className={styles.list}>
          {campaigns.map((campaign) => (
            <li key={campaign.id} className={styles.row}>
              <Checkbox
                label={campaign.name}
                checked={selectedIds.includes(campaign.id)}
                onChange={() => toggle(campaign.id)}
              />
              <span className={styles.owner}>
                {campaign.assignedUser.name}
                {campaign.status === 'archived' && ' / archived'}
              </span>
            </li>
          ))}
          {error && <li className={styles.row}>{error.message}</li>}
          {result && campaigns.length === 0 && (
            <li className={styles.row}>No campaigns found</li>
          )}
        </ul>
        {result?.meta.total > MAX_ROWS && (
          <p>Showing the first {MAX_ROWS}. Use the search to find the others.</p>
        )}
      </ModalBody>
      <ModalActions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={selectedIds.length === 0} onClick={() => onAssign(selectedIds)}>
          Assign: {selectedIds.length}
        </Button>
      </ModalActions>
    </Modal>
  );
}
