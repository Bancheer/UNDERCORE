import { Button } from './Button.jsx';
import styles from './FormModal.module.css';
import { Modal, ModalActions, ModalBody } from './Modal.jsx';

/** A window with a form in two columns. form: the result of useForm(). */
export function FormModal({ title, label, form, submitLabel, onClose, children }) {
  return (
    <Modal label={label} title={title} onClose={onClose}>
      <form onSubmit={form.handleSubmit} noValidate>
        <ModalBody>
          <div className={styles.grid}>{children}</div>
          {form.submitError && (
            <p className={styles.submitError} role="alert">
              {form.submitError}.
            </p>
          )}
        </ModalBody>
        <ModalActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.isSaving}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/** A field that takes both columns. */
export function WideField({ children }) {
  return <div className={styles.wide}>{children}</div>;
}
