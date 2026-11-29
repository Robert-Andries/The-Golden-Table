import { useActionState, type ReactNode } from "react";
import Modal from "../../../components/Modal";
import Input from "../../../components/Input";
import useModal from "../../../components/useModal";
import ConfirmationDialog from "../../../components/ConfirmationDialog";
import useDeleteTag from "../../../communication/dish/deleteTag/useDeleteTag";
import { errorMessage } from "../../../common/orders";
import modifyTagAction from "./modifyTagAction";
import styles from "./Tags.module.css";
import type { DishTag } from "../../../types/dishTag";
import { Can } from "../../../auth/Can";

type Props = {
  tag: DishTag;
  isOpen: boolean;
  onClose: () => void;
};

export default function ModifyTagModal({
  tag,
  isOpen,
  onClose,
}: Readonly<Props>): ReactNode {
  const {
    isOpen: confirmationIsOpen,
    open: confirmationOpen,
    close: confirmationClose,
  } = useModal();
  const deleteTagMutation = useDeleteTag();

  function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    deleteTagMutation.reset();
    confirmationOpen();
  }

  function deleteTag() {
    // The dialog stays open until the server answers, so a failure is shown in it
    deleteTagMutation.mutate(tag.id, {
      onSuccess: () => {
        confirmationClose();
        onClose();
      },
    });
  }

  function boundModifyAction(formState: unknown, formData: FormData) {
    return modifyTagAction(formState, formData, tag.id, onClose);
  }

  const [formState, formAction, pending] = useActionState(boundModifyAction, {
    errors: [],
    name: tag.value,
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form action={formAction} className={styles.form}>
        <h2 className={styles.modalTitle}>Modify Tag</h2>
        {formState.errors.length > 0 && (
          <div className={styles.errorContainer}>
            {formState.errors.map((error, index) => (
              <p key={index} className={styles.errorMessage}>
                {error}
              </p>
            ))}
          </div>
        )}
        <Input type="text" name="Name" defaultText={formState.name} />

        <div className={styles.buttonGroup}>
          <Can permission="dishes:delete-tag">
            <button
              type="button"
              onClick={handleDelete}
              className={styles.deleteBtn}
              disabled={pending || deleteTagMutation.isPending}
            >
              Delete
            </button>
          </Can>
          <button
            type="button"
            onClick={onClose}
            className={styles.cancelBtn}
            disabled={pending}
          >
            Cancel
          </button>
          <Can permission="dishes:edit-tag">
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={pending}
            >
              {pending ? "Submitting..." : `Submit`}
            </button>
          </Can>
        </div>
      </form>

      <ConfirmationDialog
        isOpen={confirmationIsOpen}
        onClose={confirmationClose}
        onSubmit={deleteTag}
        pending={deleteTagMutation.isPending}
        errors={deleteTagMutation.isError ? [errorMessage(deleteTagMutation.error)] : []}
        title="Are you sure you want to delete this tag?"
        message="This action is irreversible and permanent!"
      />
    </Modal>
  );
}
