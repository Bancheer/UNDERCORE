import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Input } from '../../components/Input.jsx';
import { Modal, ModalActions, ModalBody } from '../../components/Modal.jsx';
import { Select } from '../../components/Select.jsx';
import { CAMPAIGN_STATUSES, COUNTRIES, VERTICALS } from '../../constants/campaigns.js';
import { createCampaign, updateCampaign } from '../../services/campaignService.js';
import { formatCampaignId } from '../../utils/format.js';
import styles from './CampaignFormModal.module.css';
import { validateCampaign } from './validateCampaign.js';

/** Archiving has its own action with a confirmation, so it is not in this list. */
const FORM_STATUSES = CAMPAIGN_STATUSES.filter((status) => status.value !== 'archived');

function getInitialForm(campaign) {
  return {
    name: campaign?.name ?? '',
    trafficSourceId: String(campaign?.trafficSource.id ?? ''),
    assignedUserId: String(campaign?.assignedUser.id ?? ''),
    countryCode: campaign?.countryCode ?? '',
    vertical: campaign?.vertical ?? '',
    dailyBudget: campaign?.dailyBudget ?? '',
    status: campaign?.status ?? 'draft',
  };
}

/** Creates a campaign, or edits one when "campaign" is given. */
export function CampaignFormModal({ campaign, options, onSaved, onClose }) {
  const [form, setForm] = useState(() => getInitialForm(campaign));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  /** Everything a field needs to be controlled by this form. */
  function bind(name) {
    return {
      name,
      value: form[name],
      error: errors[name],
      onChange: (event) => {
        setForm({ ...form, [name]: event.target.value });
        setErrors({ ...errors, [name]: undefined });
      },
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const nextErrors = validateCampaign(form);
    setErrors(nextErrors);

    const firstInvalidName = Object.keys(nextErrors)[0];
    if (firstInvalidName) {
      formElement.elements[firstInvalidName].focus();
      return;
    }

    setIsSaving(true);
    setSubmitError(null);
    try {
      if (campaign) {
        await updateCampaign(campaign.id, form);
      } else {
        await createCampaign(form);
      }
      onSaved(campaign ? `Saved: ${form.name}` : `Created: ${form.name}`);
    } catch (error) {
      setSubmitError(error.message);
      setIsSaving(false);
    }
  }

  return (
    <Modal
      label={campaign ? `ID / ${formatCampaignId(campaign.id)}` : 'New record'}
      title={campaign ? 'Edit campaign' : 'Create campaign'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <ModalBody>
          <div className={styles.grid}>
            <div className={styles.wide}>
              <Input
                label="Campaign name"
                placeholder="Offer / Geo / Angle"
                {...bind('name')}
              />
            </div>
            <Select
              label="Traffic source"
              placeholder="Select"
              options={options.sources}
              {...bind('trafficSourceId')}
            />
            <Select
              label="Media buyer"
              placeholder="Select"
              options={options.buyers}
              {...bind('assignedUserId')}
            />
            <Select
              label="Country"
              placeholder="Select"
              options={COUNTRIES}
              {...bind('countryCode')}
            />
            <Select
              label="Vertical"
              placeholder="Select"
              options={VERTICALS}
              {...bind('vertical')}
            />
            <Input
              label="Daily budget, USD"
              inputMode="decimal"
              placeholder="150.00"
              {...bind('dailyBudget')}
            />
            <Select label="Status" options={FORM_STATUSES} {...bind('status')} />
          </div>
          {submitError && (
            <p className={styles.submitError} role="alert">
              {submitError}. Try again.
            </p>
          )}
        </ModalBody>
        <ModalActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            {campaign ? 'Save changes' : 'Create campaign'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
