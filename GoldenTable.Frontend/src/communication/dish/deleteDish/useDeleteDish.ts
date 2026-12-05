import { useMutation } from "@tanstack/react-query";
import invalidateCatalog from "../../common/invalidateCatalog";
import queryClient from "../../common/queryClient";
import fetchDeleteDish from "./fetchDeleteDish";

export default function useDeleteDish() {
  return useMutation({
    mutationFn: fetchDeleteDish,
    onSuccess: async (_data, dishId) => {
      // The dish is gone: drop its cached details instead of refetching a 404
      queryClient.removeQueries({ queryKey: ["dish", dishId] });
      await invalidateCatalog();
    },
  });
}
