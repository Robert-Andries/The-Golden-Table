import { useState, type ReactNode } from "react";
import ImageItem from "./ImageItem";
import ModifyImageModal from "./ModifyImageModal";
import styles from "./ManageImages.module.css";
import useDeleteImage from "../../../communication/dish/deleteImage/useDeleteImage";
import useGetAllImages from "../../../communication/dish/getAllImages/useGetAllImages";
import ConfirmationDialog from "../../../components/ConfirmationDialog";
import QueryError from "../../../components/QueryError";
import { errorMessage } from "../../../common/orders";
import useModal from "../../../components/useModal";
import AddImageModal from "./AddImageModal";
import { Can } from "../../../auth/Can";

function ManageImages(): ReactNode {
  const imagesQuery = useGetAllImages();
  const deleteImage = useDeleteImage();
  const {
    isOpen: addImageModalOpen,
    open: openAddImageModal,
    close: closeAddImageModal,
  } = useModal();
  const {
    isOpen: confirmationIsOpen,
    open: openConfirmation,
    close: closeConfirmation,
  } = useModal();
  const {
    isOpen: modifyImageModal,
    open: openImageModal,
    close: closeImageModal,
  } = useModal();
  const [focusedImageId, setFocusedImageId] = useState<string>("");

  function onDeleteImage(id: string) {
    setFocusedImageId(id);
    deleteImage.reset();
    openConfirmation();
  }

  function onModifyImage(id: string) {
    setFocusedImageId(id);
    openImageModal();
  }

  function confirmDelete() {
    // The dialog stays open until the server answers, so a failure is shown in it
    deleteImage.mutate(focusedImageId, { onSuccess: closeConfirmation });
  }

  let content: ReactNode;
  if (imagesQuery.isPending) {
    content = <div className={styles.loading}>Fetching images...</div>;
  } else if (imagesQuery.isError) {
    content = (
      <QueryError
        title="Could not load the images"
        error={imagesQuery.error}
        onRetry={() => imagesQuery.refetch()}
        retrying={imagesQuery.isFetching}
      />
    );
  } else if (imagesQuery.data.length === 0) {
    content = <p className={styles.emptyState}>No images yet.</p>;
  } else {
    content = (
      <div className={styles.list}>
        {imagesQuery.data.map((image) => (
          <ImageItem
            image={image}
            onDelete={onDeleteImage}
            onModify={onModifyImage}
            key={image.id}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Manage Images</h1>
        <Can permission="dishes:create-image">
          <button className={styles.addButton} onClick={openAddImageModal}>
            Add image
          </button>
        </Can>
      </div>
      {content}

      <AddImageModal
        isOpen={addImageModalOpen}
        onClose={closeAddImageModal}
      />

      <ModifyImageModal
        isOpen={modifyImageModal}
        onClose={closeImageModal}
        imageId={focusedImageId}
      />

      <ConfirmationDialog
        isOpen={confirmationIsOpen}
        onClose={closeConfirmation}
        onSubmit={confirmDelete}
        pending={deleteImage.isPending}
        errors={deleteImage.isError ? [errorMessage(deleteImage.error)] : []}
        title="Are you sure?"
        message="This action is irreversible and the image will be deleted forever. Think carefully before pressing submit!"
      />
    </div>
  );
}

export default ManageImages;
