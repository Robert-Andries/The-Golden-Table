import baseUrl from "../../common/baseUrl.ts";
import apiFetch from "../../common/apiFetch.ts";
import fetchError from "../../common/fetchError.ts";

type RequestBody = {
    expectedVersion: number;
};

export default async function fetchRequestCancel(orderId: string, expectedVersion: number): Promise<void> {
    const url = baseUrl + `/orders/request-cancel/${orderId}`;

    const response = await apiFetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ expectedVersion } satisfies RequestBody)
    });
    if (!response.ok) {
        throw await fetchError.createAsync(`An error occurred trying to request the cancellation of specified order`, response);
    }
} 