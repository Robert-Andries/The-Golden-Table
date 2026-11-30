import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import useGetAllDishes from "../../communication/dish/getAllDishes/useGetAllDishes";
import QueryError from "../../components/QueryError";
import useGetOrdersByCustomer from "../../communication/order/getOrdersByCustomer/useGetOrdersByCustomer";
import OrderList from "./OrderList";
import styles from "./Orders.module.css";

export default function MyOrders(): ReactNode {
  const orders = useGetOrdersByCustomer();
  const dishes = useGetAllDishes();

  let content: ReactNode;
  if (orders.isPending) {
    content = <div className={styles.loading}>Loading your orders...</div>;
  } else if (orders.isError) {
content = (
      <QueryError
        title="Could not load your orders"
        error={orders.error}
        onRetry={() => orders.refetch()}
        retrying={orders.isFetching}
      />
    );
  } else if (orders.data.length === 0) {
    content = (
      <div className={styles.emptyState}>
        <p>You have not placed any order yet.</p>
        <Link to="/shop" className={styles.primaryBtn}>
          Browse the shop
        </Link>
      </div>
    );
  } else {
    content = <OrderList orders={orders.data} dishes={dishes.data ?? []} />;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>My orders</h1>
        <Link to="/cart" className={styles.secondaryBtn}>
          Go to cart
        </Link>
      </div>
      {dishes.isError && (
        <QueryError
          title="Dish names and prices could not be loaded"
          error={dishes.error}
          onRetry={() => dishes.refetch()}
          retrying={dishes.isFetching}
        />
      )}
      {content}
    </div>
  );
}
