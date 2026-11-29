import type { ReactNode } from "react";
import type { OrderStatus } from "../../types/orderStatus";
import styles from "./Order.module.css";

type Props = {
  status: OrderStatus;
};

export default function OrderStatusBadge({ status }: Readonly<Props>): ReactNode {
  return <span className={`${styles.badge} ${styles[status]}`}>{status}</span>;
}
