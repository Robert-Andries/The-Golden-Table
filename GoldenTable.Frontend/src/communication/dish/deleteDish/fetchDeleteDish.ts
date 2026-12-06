import baseUrl from "../../common/baseUrl";
import fetchError from "../../common/fetchError";
import apiFetch from "../../common/apiFetch";

export default async function fetchDeleteDish(dishId: string) {
  const url = baseUrl + `/dishes/delete/${dishId}`;
  const response = await apiFetch(url, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw await fetchError.createAsync(`Could not delete dish`, response);
  }
}
