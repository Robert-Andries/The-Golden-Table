import { type ReactNode } from "react";
import styles from "./EditDish.module.css";
import AddDishForm from "./AddDishForm";
import useGetAllTags from "../../../communication/dish/getAllTags/useGetAllTags";
import QueryError from "../../../components/QueryError";

function AddDish(): ReactNode {
  const {
    data: tagData,
    isPending: tagIsPending,
    isError: tagIsError,
    error: tagError,
    refetch: refetchTags,
    isFetching: tagIsFetching,
  } = useGetAllTags();

  if (tagIsPending) {
    return <div className={styles.loading}>Loading form...</div>;
  }

  if (tagIsError) {
    return (
      <QueryError
        title="Could not load the tags needed by the form"
        error={tagError}
        onRetry={() => refetchTags()}
        retrying={tagIsFetching}
      />
    );
  }

  if (!tagData) {
    return null;
  }

  return <AddDishForm tagData={tagData} />;
}

export default AddDish;

