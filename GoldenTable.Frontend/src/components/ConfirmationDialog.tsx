import type { ReactNode } from "react";
import Modal from "./Modal";
import styles from "./ConfirmationDialog.module.css";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  title: string;
  message: string;
  /**
   * Set while the confirmed operation runs: the dialog stays open, its buttons are
   * disabled and onSubmit is expected to close it on success. Leave undefined for a
   * dialog that closes as soon as Submit is clicked.
   */
  pending?: boolean;
  /** Why the confirmed operation failed, shown inside the dialog. */
  errors?: string[];
};

export default function ConfirmationDialog({
  isOpen,
  onClose,
  onSubmit,
  title,
  message,
  pending,
  errors = [],
}: Readonly<Props>): ReactNode {
  const tracksOperation = pending !== undefined;

  function handleSubmit() {
    onSubmit();
    if (!tracksOperation) onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={pending ? () => {} : onClose} title={title}>
      <div className={styles.container}>
        <p className={styles.message}>{message}</p>
        {errors.length > 0 && (
          <div className={styles.errorContainer} role="alert">
            {errors.map((error) => (
              <p key={error} className={styles.errorMessage}>
                {error}
              </p>
            ))}
          </div>
        )}
        <div className={styles.actions}>
          <button
            className={styles.cancelButton}
            type="button"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </button>
          <button
            className={styles.submitButton}
            type="button"
            onClick={handleSubmit}
            disabled={pending}
          >
            {pending ? "Working..." : "Submit"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
