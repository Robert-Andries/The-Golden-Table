import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../auth/useAuth";
import { Permissions } from "../../../auth/permissions";

import { allOrderStatuses } from "../../../common/orders";
import useGetAllDishes from "../../../communication/dish/getAllDishes/useGetAllDishes";
import QueryError from "../../../components/QueryError";
import useGetOrders from "../../../communication/order/getOrders/useGetOrders";
import type { Dish } from "../../../types/dish";
import type { Order } from "../../../types/order";
import type { OrderStatus } from "../../../types/orderStatus";
import OrderList from "../../orders/OrderList";
import styles from "../../orders/Orders.module.css";

const CANCEL_REQUESTED = "CancelRequested";
type Filter = "All" | OrderStatus | typeof CANCEL_REQUESTED;

type Props = {
  orders: Order[];
  dishes: Dish[];
};

function matchesFilter(order: Order, selected: Filter): boolean {
  if (selected === "All") return true;
  if (selected === CANCEL_REQUESTED) return order.cancelRequested;
  return order.status === selected;
}

function DisplayOrders({ orders, dishes }: Readonly<Props>): ReactNode {
  const { hasPermission } = useAuth();
  const [selected, setSelected] = useState<Filter>("All");
  const filters: Filter[] = ["All", ...allOrderStatuses, CANCEL_REQUESTED];
  const displayed = orders.filter((o) => matchesFilter(o, selected));

  function label(f: Filter): string {
    const count = orders.filter((o) => matchesFilter(o, f)).length;
    const name = f === CANCEL_REQUESTED ? "Cancel requested" : f;
    return `${name} (${count})`;
  }

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Filter orders">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            className={`${styles.filterChip} ${f === selected ? styles.filterChipActive : ""}`}
            aria-pressed={f === selected}
            onClick={() => setSelected(f)}
          >
            {label(f)}
          </button>
        ))}
      </div>
      {displayed.length === 0 ? (
        <div className={styles.emptyState}>No orders match this filter.</div>
      ) : (
        <OrderList
          orders={displayed}
          dishes={dishes}
          showCustomer
          linkToDetails={hasPermission(Permissions.GetOrderById)}
        />
      )}
    </>
  );
}

export default function AdminOrders(): ReactNode {
  const orders = useGetOrders();
  const dishes = useGetAllDishes();

  let content: ReactNode;
  if (orders.isPending) {
    content = <div className={styles.loading}>Loading orders, please wait...</div>;
  } else if (orders.isError) {
content = (
      <QueryError
        title="Could not load the orders"
        error={orders.error}
        onRetry={() => orders.refetch()}
        retrying={orders.isFetching}
      />
    );
  } else if (orders.data.length === 0) {
    content = <div className={styles.emptyState}>No orders yet.</div>;
  } else {
    content = <DisplayOrders orders={orders.data} dishes={dishes.data ?? []} />;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Orders</h1>
        <Link to="/admin" className={styles.backLink}>
          ← Admin dashboard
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
