import { useState, type ReactNode } from "react";
import useGetAllTags from "../../../communication/dish/getAllTags/useGetAllTags";
import CreateTagModal from "./CreateTagModal";
import ModifyTagModal from "./ModifyTagModal";
import useModal from "../../../components/useModal";
import { Can } from "../../../auth/Can";
import { useAuth } from "../../../auth/useAuth";
import { Permissions } from "../../../auth/permissions";
import QueryError from "../../../components/QueryError";
import styles from "./Tags.module.css";
import type { DishTag } from "../../../types/dishTag";

type Props = {
  tagsQuery: ReturnType<typeof useGetAllTags>;
};

function DisplayTags({ tagsQuery }: Readonly<Props>): ReactNode {
  const tags = tagsQuery.data ?? [];
  const { isOpen: createModalIsOpen, close: createModalClose, open: createModalOpen } = useModal();
  const { isOpen: modifyModalIsOpen, close: modifyModalClose, open: modifyModalOpen } = useModal();
  const [selectedTag, setSelectedTag] = useState<DishTag | null>(null);
  const { hasAnyPermission } = useAuth();
  // The tag dialog only offers edit and delete, so it opens only for someone who can do either
  const canModifyTags = hasAnyPermission([Permissions.EditTag, Permissions.DeleteTag]);

  function handleTagClick(tagId: string) {
    if (!canModifyTags) return;
    const tag = tags.find((t) => t.id === tagId);
    if (tag) {
      setSelectedTag(tag);
      modifyModalOpen();
    }
  }

  function handleAddTag() {
    createModalOpen();
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Tags Management</h1>
        <Can permission="dishes:create-tag">
          <button className={styles.addButton} onClick={handleAddTag}>Add a tag</button>
        </Can>
      </div>

      {tagsQuery.isPending && <div className={styles.loading}>Loading tags...</div>}
      {tagsQuery.isError && (
        <QueryError
          title="Could not load the tags"
          error={tagsQuery.error}
          onRetry={() => tagsQuery.refetch()}
          retrying={tagsQuery.isFetching}
        />
      )}
      {tagsQuery.isSuccess && (
      <div className={styles.tagsGrid}>
        {tags.length === 0 ? (
          <p className={styles.emptyState}>No tags found!</p>
        ) : (
          tags.map((tag) =>
            canModifyTags ? (
              <button
                key={tag.id}
                type="button"
                className={styles.tagCard}
                onClick={() => handleTagClick(tag.id)}
              >
                <span className={styles.tagValue}>{tag.value}</span>
              </button>
            ) : (
              <div key={tag.id} className={`${styles.tagCard} ${styles.readOnly}`}>
                <h3 className={styles.tagValue}>{tag.value}</h3>
              </div>
            ),
          )
        )}
      </div>
      )}

      <CreateTagModal isOpen={createModalIsOpen} onClose={createModalClose} />
      {selectedTag && (
        <ModifyTagModal tag={selectedTag} isOpen={modifyModalIsOpen} onClose={modifyModalClose} />
      )}
    </div>
  );
}

function Tags() {
  const tagsQuery = useGetAllTags();
  return <DisplayTags tagsQuery={tagsQuery} />;
}

export default Tags;
