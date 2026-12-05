import type { DishTag } from "../../../types/dishTag";
import styles from "./EditDish.module.css";

type Props = {
  tagData: DishTag[];
  activeTags: string[];
  onTagClick: (tagValue: string) => void;
};

export default function DishTagSelector({ tagData, activeTags, onTagClick }: Readonly<Props>) {
  return (
    <div className={styles.tagsSection}>
      <p className={styles.tagsTitle}>Tags</p>
      <div className={styles.tags}>
        {tagData.map((tag) => {
          const isActive = activeTags.includes(tag.value);
          return (
            <button
              key={tag.id}
              type="button"
              className={`${styles.tag} ${isActive ? styles.active : ""}`}
              onClick={() => onTagClick(tag.value)}
              aria-pressed={isActive}
            >
              {tag.value}
            </button>
          );
        })}
      </div>
    </div>
  );
}
