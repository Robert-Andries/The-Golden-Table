import { type ReactNode } from "react";
import { useParams } from "react-router-dom";
import styles from "./EditDish.module.css";
import EditDishForm from "./EditDishForm";
import { ApplicationError } from "../../../common/ApplicationError";
import useGetAllTags from "../../../communication/dish/getAllTags/useGetAllTags";
import useGetDish from "../../../communication/dish/getDish/useGetDish";
import QueryError from "../../../components/QueryError";

function EditDish(): ReactNode {
  const { id } = useParams<{ id: string }>();
  const dishQuery = useGetDish(id);
  const tagsQuery = useGetAllTags();
  const { data, isPending } = dishQuery;
  const { data: tagData, isPending: tagIsPending } = tagsQuery;

  if (!id) {
    throw new ApplicationError("Dish ID is missing from the URL.", 400);
  }

  if (isPending || tagIsPending) {
    return <div className={styles.loading}>Loading dish details...</div>;
  }

  let failed: typeof dishQuery | typeof tagsQuery | null = null;
  if (dishQuery.isError) {
    failed = dishQuery;
  } else if (tagsQuery.isError) {
    failed = tagsQuery;
  }
  if (failed) {
    return (
      <QueryError
        title={failed === dishQuery ? "Could not load the dish" : "Could not load the tags"}
        error={failed.error!}
        onRetry={() => failed.refetch()}
        retrying={failed.isFetching}
      />
    );
  }

  if (!data || !tagData) {
    return null;
  }

  return <EditDishForm key={data.id} data={data} tagData={tagData} />;
}

export default EditDish;
