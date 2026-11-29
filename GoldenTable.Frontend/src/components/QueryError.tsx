import type { ReactNode } from "react";
import styles from "./QueryError.module.css";

type Props = {
  error: Error;
  /** Shown before the error message, e.g. "Could not load the dishes". */
  title?: string;
  onRetry?: () => void;
  retrying?: boolean;
};

/** A visible, announced error for a failed request, with an optional way to try again. */
export default function QueryError({ error, title, onRetry, retrying = false }: Readonly<Props>): ReactNode {
  return (
    <div className={styles.container} role="alert">
      <p className={styles.message}>
        {title && <strong>{title}. </strong>}
        {error.message}
      </p>
      {onRetry && (
        <button type="button" className={styles.retryButton} onClick={onRetry} disabled={retrying}>
          {retrying ? "Retrying..." : "Try again"}
        </button>
      )}
    </div>
  );
}
