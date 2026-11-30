import queryClient from "./queryClient";

/**
 * Refreshes everything the catalog is cached under. Dishes embed their tag values and
 * image URIs, so a change to a tag or an image must refresh the dishes too, not only
 * the tag or image lists. Prefix matching also covers ["dishes", "tags"] and ["images", id].
 */
export default async function invalidateCatalog(): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["dishes"] }),
    queryClient.invalidateQueries({ queryKey: ["dish"] }),
    queryClient.invalidateQueries({ queryKey: ["images"] }),
  ]);
}
