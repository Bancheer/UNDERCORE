import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Modal, ModalActions, ModalBody } from '../../components/Modal.jsx';
import { Select } from '../../components/Select.jsx';
import { SkeletonLoader } from '../../components/SkeletonLoader.jsx';
import { PROVIDERS } from '../../constants/integrations.js';
import { useAction } from '../../hooks/useAction.js';
import { useRequest } from '../../hooks/useRequest.js';
import {
  linkCampaign,
  listProviderCampaigns,
  unlinkCampaign,
} from '../../services/adminService.js';
import { listCampaigns } from '../../services/campaignService.js';
import styles from './LinksModal.module.css';

/** The biggest page that the API returns. */
const MAX_ROWS = 100;

/** Shows which campaign of the external system is which campaign here. */
export function LinksModal({ integration, onClose }) {
  const { id, provider } = integration;
  const { data: external, error } = useRequest(listProviderCampaigns, { id });
  const { data: ours } = useRequest(listCampaigns, {
    sort: 'name',
    order: 'asc',
    limit: MAX_ROWS,
  });
  const [savingId, setSavingId] = useState(null);
  const runAction = useAction();

  const linkedIds = new Set(external?.map((item) => item.campaign?.id));
  const freeCampaigns = (ours?.data ?? []).filter(
    (item) => item.status !== 'archived' && !linkedIds.has(item.id),
  );

  // Campaigns that still need a decision come first
  const rows = external?.toSorted((a, b) => Boolean(a.campaign) - Boolean(b.campaign));

  async function changeLink({ externalId, name }, campaignId) {
    setSavingId(externalId);
    await runAction(
      () =>
        campaignId
          ? linkCampaign(id, externalId, Number(campaignId))
          : unlinkCampaign(id, externalId),
      campaignId ? `Linked: ${name}` : `The link is removed: ${name}`,
    );
    setSavingId(null);
  }

  return (
    <Modal label={PROVIDERS[provider].name} title="Linked campaigns" onClose={onClose}>
      <ModalBody>
        <p>
          Statistics are saved only for linked campaigns. A new link loads the last 30
          days. Removing a link keeps the numbers.
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error.message}.
          </p>
        )}
        {!error && !external && <SkeletonLoader height="18rem" />}
        {rows && (
          <ul className={styles.list}>
            {rows.map((item) => (
              <li key={item.externalId} className={styles.row}>
                <span className={styles.name}>
                  {item.name}
                  <span className="tech-label">{item.externalId}</span>
                </span>
                {item.campaign ? (
                  <span className={styles.linked}>
                    {item.campaign.name}
                    <Button
                      variant="secondary"
                      disabled={savingId !== null}
                      onClick={() => changeLink(item, null)}
                      aria-label={`Unlink ${item.name}`}
                    >
                      Unlink
                    </Button>
                  </span>
                ) : (
                  <Select
                    label={`Campaign for ${item.name}`}
                    isLabelHidden
                    placeholder="Not linked"
                    options={freeCampaigns.map((campaign) => ({
                      value: String(campaign.id),
                      label: campaign.name,
                    }))}
                    value=""
                    disabled={savingId !== null}
                    onChange={(event) => changeLink(item, event.target.value)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <ModalActions>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </ModalActions>
    </Modal>
  );
}
