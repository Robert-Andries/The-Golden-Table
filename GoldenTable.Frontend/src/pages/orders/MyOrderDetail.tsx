import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { Can } from "../../auth/Can";
import { Permissions } from "../../auth/permissions";

import { ApplicationError } from "../../common/ApplicationError";
import { canEditOrder, errorMessage, isOrderFinished, shortId } from "../../common/orders";
import useGetAllDishes from "../../communication/dish/getAllDishes/useGetAllDishes";
import QueryError from "../../components/QueryError";
import useGetMyOrderById from "../../communication/order/getMyOrderById/useGetMyOrderById";
import useRequestCancel from "../../communication/order/requestCancel/useRequestCancel";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import FormErrors from "../../components/order/FormErrors";
import OrderSummary from "../../components/order/OrderSummary";
import useNotification from "../../components/order/useNotification";
import useModal from "../../components/useModal";
import type { Dish } from "../../types/dish";
import type { Order } from "../../types/order";
import ModifyItemsModal from "./ModifyItemsModal";
import UpdateAddressModal from "./UpdateAddressModal";
import styles from "./Orders.module.css";

type Props = {
  order: Order;
  dishes: Dish[];
};

function DisplayMyOrder({ order, dishes }: Readonly<Props>): ReactNode {
  const { message, notify } = useNotification();
  const itemsModal = useModal();
  const addressModal = useModal();
  const cancelDialog = useModal();
  const requestCancel = useRequestCancel();
  const [errors, setErrors] = useState<string[]>([]);

  const editable = canEditOrder(order.status);
  const finished = isOrderFinished(order.status);

  function handleRequestCancel() {
    setErrors([]);
    requestCancel.mutate({ orderId: order.id, expectedVersion: order.version }, {
      onSuccess: () => notify("Your cancellation request was sent."),
      onError: (error) => setErrors([errorMessage(error)]),
    });
  }

  return (
    <>
      {message && <div className={styles.notification}>{message}</div>}

      <section className={styles.section}>
        {finished ? (
          <p className={styles.note}>This order is {order.status.toLowerCase()} and can no longer be changed.</p>
        ) : (
          <div className={styles.actions}>
            {editable && (
              <>
                <Can permission={Permissions.ModifyItems}>
                  <button type="button" className={styles.secondaryBtn} onClick={itemsModal.open}>
                    Modify items
                  </button>
                </Can>
                <Can permission={Permissions.UpdateAddress}>
                  <button type="button" className={styles.secondaryBtn} onClick={addressModal.open}>
                    Change address
                  </button>
                </Can>
              </>
            )}
            <Can permission={Permissions.RequestCancel}>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={cancelDialog.open}
                disabled={order.cancelRequested || requestCancel.isPending}
              >
                {order.cancelRequested ? "Cancellation requested" : "Request cancellation"}
              </button>
            </Can>
          </div>
        )}
        <FormErrors errors={errors} />
      </section>

      <OrderSummary order={order} dishes={dishes} />

      {editable && itemsModal.isOpen && (
        <ModifyItemsModal order={order} dishes={dishes} onClose={itemsModal.close} onSaved={notify} />
      )}
      {editable && addressModal.isOpen && (
        <UpdateAddressModal order={order} onClose={addressModal.close} onSaved={notify} />
      )}
      <ConfirmationDialog
        isOpen={cancelDialog.isOpen}
        onClose={cancelDialog.close}
        onSubmit={handleRequestCancel}
        title="Request the cancellation of this order?"
        message="The restaurant staff will review your request and cancel the order if it is still possible."
      />
    </>
  );
}

export default function MyOrderDetail(): ReactNode {
  const { id } = useParams<{ id: string }>();
  const orderQuery = useGetMyOrderById(id);
  const dishes = useGetAllDishes();

  if (!id) {
    throw new ApplicationError("Order ID is missing from the URL.", 400);
  }

  let content: ReactNode;
  if (orderQuery.isPending) {
    content = <div className={styles.loading}>Loading the order...</div>;
  } else if (orderQuery.isError) {
content = (
      <QueryError
        title="Could not load the order"
        error={orderQuery.error}
        onRetry={() => orderQuery.refetch()}
        retrying={orderQuery.isFetching}
      />
    );
  } else {
    content = <DisplayMyOrder order={orderQuery.data} dishes={dishes.data ?? []} />;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Order #{shortId(id)}</h1>
        <Link to="/orders" className={styles.backLink}>
          ← All my orders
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
