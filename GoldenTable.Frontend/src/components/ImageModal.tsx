import type { ReactNode } from "react";
import { useState, useEffect } from "react";
import Modal from "./Modal";
import QueryError from "./QueryError";
import useGetAllImages from "../communication/dish/getAllImages/useGetAllImages";
import styles from "./ImageModal.module.css";
import type { Image } from "../types/image";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  dishId?: string;
  preSelectedImageIds?: string[];
  extractedImages: (selectedImages: Image[]) => void;
};

export default function ImageModal({
  isOpen,
  onClose,
  dishId,
  preSelectedImageIds,
  extractedImages,
}: Readonly<Props>): ReactNode {
  const { data: allImages, isLoading, isError, error, refetch, isFetching } = useGetAllImages();
  const images = allImages?.filter((image) => !image.dishId || image.dishId === dishId);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(preSelectedImageIds)
  );

  // Sync pre-selected IDs when the modal opens or the prop changes
  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedIds(new Set(preSelectedImageIds));
    }
  }, [isOpen, preSelectedImageIds]);

  function handleToggleImage(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleCancel() {
    onClose();
  }

  function handleSubmit() {
    if (!images) return;

    const selected = images.filter((img) => selectedIds.has(img.id));
    extractedImages(selected);
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={handleCancel} title="Select Images">
      {isLoading && <p className={styles.loading}>Loading images…</p>}

      {isError && (
        <QueryError
          title="Could not load the images"
          error={error}
          onRetry={() => refetch()}
          retrying={isFetching}
        />
      )}

      {images?.length === 0 && (
        <p className={styles.empty}>No images available.</p>
      )}

      {images && images.length > 0 && (
        <div className={styles.grid}>
          {images.map((img) => {
            const isSelected = selectedIds.has(img.id);
            return (
              <label
                key={img.id}
                className={`${styles.imageCard} ${isSelected ? styles.selected : ""}`}
              >
                <input
                  type="checkbox"
                  className={styles.checkbox}
                  checked={isSelected}
                  onChange={() => handleToggleImage(img.id)}
                  aria-label={img.name}
                />
                <img
                  src={img.uri}
                  alt=""
                  className={styles.image}
                />
                {isSelected && <span className={styles.checkmark} aria-hidden="true">✓</span>}
                <span className={styles.info}>
                  <span className={styles.name}>{img.name}</span>
                  <span className={styles.description}>
                    {img.description.length > 30
                      ? img.description.slice(0, 30) + "…"
                      : img.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={handleCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className={styles.submitButton}
          onClick={handleSubmit}
        >
          Submit
        </button>
      </div>
    </Modal>
  );
}
