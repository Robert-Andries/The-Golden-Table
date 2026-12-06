import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

import placeholderImg from "../../assets/default-placeholder-food.png";
import useGetAllDishes from "../../communication/dish/getAllDishes/useGetAllDishes";
import useDeleteDish from "../../communication/dish/deleteDish/useDeleteDish";
import { Can } from "../../auth/Can";
import { ImagePermissions, Permissions, TagPermissions } from "../../auth/permissions";
import { errorMessage } from "../../common/orders";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import QueryError from "../../components/QueryError";
import type { Dish } from "../../types/dish";
import styles from "./AdminIndex.module.css";

export default function AdminIndex(): ReactNode {
  const dishesQuery = useGetAllDishes();
  const location = useLocation();
  const locationState = location.state as { message?: string };
  const [notification, setNotification] = useState<string | undefined>(
    locationState?.message
  );
  const [dishToDelete, setDishToDelete] = useState<Dish | null>(null);
  // Destructured: the mutation object is new on every render, but mutate and reset are stable,
  // so the callbacks below only change when the dish to delete does
  const {
    mutate: mutateDeleteDish,
    reset: resetDeleteDish,
    isPending: isDeletingDish,
    isError: deleteDishFailed,
    error: deleteDishError,
  } = useDeleteDish();

  function askToDelete(dish: Dish) {
    resetDeleteDish();
    setDishToDelete(dish);
  }

  function deleteDish() {
    if (!dishToDelete) return;
    const { id, name } = dishToDelete;
    // The dialog stays open until the server answers, so a failure is shown in it
    mutateDeleteDish(id, {
      onSuccess: () => {
        setDishToDelete(null);
        setNotification(`"${name}" was deleted`);
      },
    });
  }

  useEffect(() => {
    if (notification) {
      window.history.replaceState({}, "");
      const timer = setTimeout(() => {
        setNotification(undefined);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  let content: ReactNode;
  if (dishesQuery.isPending) {
    content = <div className={styles.loading}>Loading dishes, please wait...</div>;
  } else if (dishesQuery.isError) {
    content = (
      <QueryError
        title="Could not load the dishes"
        error={dishesQuery.error}
        onRetry={() => dishesQuery.refetch()}
        retrying={dishesQuery.isFetching}
      />
    );
  } else if (dishesQuery.data.length === 0) {
    content = <div className={styles.emptyState}>No dishes found!</div>;
  } else {
    content = (
      <div className={styles.list}>
        {dishesQuery.data.map((dish) => (
          <div key={dish.id} className={styles.row}>
            <img
              className={styles.image}
              src={dish.imagesUris?.[0] || placeholderImg}
              alt={dish.name}
            />
            <div className={styles.details}>
              <h2 className={styles.name}>{dish.name}</h2>
              <div className={styles.tags}>
                {dish.tags?.map((tag) => (
                  <h4 key={tag} className={styles.tag}>
                    {tag}
                  </h4>
                ))}
              </div>
            </div>
            <Can permission="dishes:edit">
              <NavLink to={`edit/${dish.id}`} className={styles.editButton}>
                Edit
              </NavLink>
            </Can>
            <Can permission={Permissions.DeleteDish}>
              <button
                type="button"
                className={styles.deleteButton}
                onClick={() => askToDelete(dish)}
                disabled={isDeletingDish}
                aria-label={`Delete ${dish.name}`}
              >
                Delete
              </button>
            </Can>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {notification && (
        <div className={styles.notification}>
          {notification}
        </div>
      )}
      <div className={styles.header}>
        <h1 className={styles.title}>Admin Dashboard</h1>
        <Can permission="orders:get-all">
          <NavLink to="orders" className={styles.addButton}>
            Manage Orders
          </NavLink>
        </Can>
        <Can permissions={ImagePermissions}>
          <NavLink to="images" className={styles.addButton}>
            Manage Images
          </NavLink>
        </Can>
        <Can permissions={TagPermissions}>
          <NavLink to="tags" className={styles.addButton}>
            Manage Tags
          </NavLink>
        </Can>
        <Can permission="dishes:create">
          <NavLink to="add" className={styles.addButton}>
            Add a new dish
          </NavLink>
        </Can>
      </div>
      {content}
      <ConfirmationDialog
        isOpen={dishToDelete !== null}
        onClose={() => setDishToDelete(null)}
        onSubmit={deleteDish}
        pending={isDeletingDish}
        errors={deleteDishFailed ? [errorMessage(deleteDishError)] : []}
        title={`Are you sure you want to delete "${dishToDelete?.name ?? ""}"?`}
        message="This action is irreversible and permanent!"
      />
    </div>
  );
}