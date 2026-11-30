import { useMutation } from "@tanstack/react-query";
import invalidateCatalog from "../../common/invalidateCatalog";
import fetchDeleteImage from "./fetchDeleteImage";

export default function useDeleteImage() {
  return useMutation({
    mutationFn: fetchDeleteImage,
    onSuccess: invalidateCatalog,
  });
}
