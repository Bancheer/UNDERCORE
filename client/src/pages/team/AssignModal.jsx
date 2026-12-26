import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Checkbox } from '../../components/Checkbox.jsx';
import { Modal, ModalActions, ModalBody } from '../../components/Modal.jsx';
import { SearchInput } from '../../components/SearchInput.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { listAssignments } from '../../services/adminService.js';
import styles from './AssignModal.module.css';

/** Moves campaigns of other buyers to this user. onAssign(ids) saves the choice. */
export function AssignModal({ user, onAssign, onClose }) {
  const { data } = useRequest(listAssignments);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  const text = search.trim().toLowerCase();
  const campaigns = (data ?? []).filter(
    (item) => item.userId !== user.id && item.name.toLowerCase().includes(text),
  );

  function toggle(id) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <Modal label={user.name} title="Assign campaigns" onClose={onClose}>
      <ModalBody>
        <SearchInput
          label="Search campaigns"
          placeholder="Campaign name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul className={styles.list}>
          {campaigns.map((campaign) => (
            <li key={campaign.id} className={styles.row}>
              <Checkbox
                label={campaign.name}
                checked={selectedIds.includes(campaign.id)}
                onChange={() => toggle(campaign.id)}
              />
              <span className={styles.owner}>{campaign.userName}</span>
            </li>
          ))}
          {campaigns.length === 0 && <li className={styles.row}>No campaigns found</li>}
        </ul>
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
