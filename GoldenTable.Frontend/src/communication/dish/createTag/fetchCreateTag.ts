import baseUrl from "../../common/baseUrl";
import FetchError from "../../common/fetchError";
import apiFetch from "../../common/apiFetch";

type RequestBody = {
  value: string;
};

export default async function fetchCreateTag(name: string): Promise<void> {
  const url = baseUrl + "/dishes/tags/create";
  const body: RequestBody = {
    value: name,
  };
  const response = await apiFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await FetchError.createAsync(`An error occurred while trying to create a tag`, response);
  }
}
