import type {OrderStatus} from "../../../types/orderStatus.ts";
import baseUrl from "../../common/baseUrl.ts";
import apiFetch from "../../common/apiFetch.ts";
import FetchError from "../../common/fetchError.ts";

type RequestBody = {
  orderId: string;
  newOrderStatus: OrderStatus;
  expectedVersion: number;
};

export default async function fetchChangeStatus(
  orderId: string,
  status: OrderStatus,
  expectedVersion: number,
): Promise<void> {
  const url = baseUrl + "/orders/change-status";
  const requestBody: RequestBody = {
    orderId: orderId,
    newOrderStatus: status,
    expectedVersion: expectedVersion
  };
  
  const response = await apiFetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(requestBody)
  });
  
  if(!response.ok) {
    throw await FetchError.createAsync("An error occurred while trying to edit status", response);
  }
}