import { useMutation } from "@tanstack/react-query";
import invalidateCatalog from "../../common/invalidateCatalog";
import fetchDeleteTag from "./fetchDeleteTag";

export default function useDeleteTag() {
  return useMutation({
    mutationFn: fetchDeleteTag,
    onSuccess: invalidateCatalog,
  });
}
