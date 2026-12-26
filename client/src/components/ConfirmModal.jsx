import { Button } from './Button.jsx';
import { Modal, ModalActions, ModalBody } from './Modal.jsx';

/** Asks before an action. The button repeats the action instead of a vague "OK". */
export function ConfirmModal({ title, confirmLabel, onConfirm, onClose, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <ModalBody>{children}</ModalBody>
      <ModalActions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </ModalActions>
    </Modal>
  );
}
