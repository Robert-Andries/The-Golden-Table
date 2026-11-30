import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

import placeholderImg from "../../assets/default-placeholder-food.png";
import useGetAllDishes from "../../communication/dish/getAllDishes/useGetAllDishes";
import { Can } from "../../auth/Can";
import { ImagePermissions, TagPermissions } from "../../auth/permissions";
import QueryError from "../../components/QueryError";
import styles from "./AdminIndex.module.css";

export default function AdminIndex(): ReactNode {
  const dishesQuery = useGetAllDishes();
  const location = useLocation();
  const locationState = location.state as { message?: string };
  const [notification, setNotification] = useState<string | undefined>(
    locationState?.message
  );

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
    </div>
  );
}