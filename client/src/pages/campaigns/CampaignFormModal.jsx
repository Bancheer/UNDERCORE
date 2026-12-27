import { FormModal, WideField } from '../../components/FormModal.jsx';
import { Input } from '../../components/Input.jsx';
import { Select } from '../../components/Select.jsx';
import { CAMPAIGN_STATUSES, COUNTRIES, VERTICALS } from '../../constants/campaigns.js';
import { useForm } from '../../hooks/useForm.js';
import { createCampaign, updateCampaign } from '../../services/campaignService.js';
import { formatCampaignId } from '../../utils/format.js';
import { validateCampaign } from './validateCampaign.js';

/** Archiving has its own action with a confirmation, so it is not in this list. */
const FORM_STATUSES = CAMPAIGN_STATUSES.filter((status) => status.value !== 'archived');

/** An archived source cannot be chosen, but a campaign that already has it keeps it. */
function getChoices(options, currentId) {
  return options.filter(
    (option) => option.isAvailable || option.value === String(currentId),
  );
}

/** Creates a campaign, or edits one when "campaign" is given. */
export function CampaignFormModal({ campaign, options, onSaved, onClose }) {
  // A media buyer has only one choice: themselves
  const onlyBuyer = options.buyers.length === 1 ? options.buyers[0].value : '';
  const form = useForm({
    initialValues: {
      name: campaign?.name ?? '',
      trafficSourceId: String(campaign?.trafficSource.id ?? ''),
      assignedUserId: String(campaign?.assignedUser.id ?? onlyBuyer),
      countryCode: campaign?.countryCode ?? '',
      vertical: campaign?.vertical ?? '',
      dailyBudget: campaign?.dailyBudget ?? '',
      status: campaign?.status ?? 'draft',
    },
    validate: validateCampaign,
    save: async (values) => {
      if (campaign) {
        await updateCampaign(campaign.id, values);
      } else {
        await createCampaign(values);
      }
      onSaved(`${campaign ? 'Saved' : 'Created'}: ${values.name}`);
    },
  });
  const { bind } = form;

  return (
    <FormModal
      label={campaign ? `ID / ${formatCampaignId(campaign.id)}` : 'New record'}
      title={campaign ? 'Edit campaign' : 'Create campaign'}
      submitLabel={campaign ? 'Save changes' : 'Create campaign'}
      form={form}
      onClose={onClose}
    >
      <WideField>
        <Input
          label="Campaign name"
          placeholder="Offer / Geo / Angle"
          {...bind('name')}
        />
      </WideField>
      <Select
        label="Traffic source"
        placeholder="Select"
        options={getChoices(options.sources, campaign?.trafficSource.id)}
        {...bind('trafficSourceId')}
      />
      <Select
        label="Media buyer"
        placeholder="Select"
        options={getChoices(options.buyers, campaign?.assignedUser.id)}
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
    </FormModal>
  );
}
