import baseUrl from "../../common/baseUrl";
import FetchError from "../../common/fetchError";
import apiFetch from "../../common/apiFetch";
import type { CreateImagePayload } from "./createImagePayload";

export async function fetchCreateImage(payload: CreateImagePayload) {
  const url = baseUrl + `/images/create`;

  const response = await apiFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await FetchError.createAsync("Failed to create image", response);
  }
}
