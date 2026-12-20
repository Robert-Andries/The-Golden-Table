const configuredBaseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL;

// Without this check, a missing variable builds URLs like "undefined/dishes/get-all",
// which the dev server answers with index.html, surfacing as a confusing JSON parse error.
if (!configuredBaseUrl) {
  throw new Error(
    "VITE_API_BASE_URL is not set. Copy .env.example to .env, set the API URL, and restart the dev server."
  );
}

const baseUrl: string = configuredBaseUrl.replace(/\/+$/, "");

export default baseUrl;
