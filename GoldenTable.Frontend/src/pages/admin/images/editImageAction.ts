import { hasMinLength, isValidUri } from "../../../common/validators";
import queryClient from "../../../communication/common/queryClient";
import type { EditImagePayload } from "../../../communication/dish/editImage/editImagePayload";
import { fetchEditImage } from "../../../communication/dish/editImage/fetchEditImage";


type ActionType = {
  errors: string[],
  name: string,
  description: string,
  uri: string
}

export default async function actionFunction(_prevState: unknown, formData : FormData, imageId : string, onClose : () => void) : Promise<ActionType> {
    const errors : string[] = [];
    const name = formData.get("Name") as string;
    const description = formData.get("Description") as string;
    const uri = formData.get("Uri") as string;

    if(hasMinLength(name, 3) === false) errors.push("The name should have at least 3 characters.");
    if(hasMinLength(description, 10) === false) errors.push("The description should have at least 10 characters.");
    if(isValidUri(uri) === false) errors.push("The uri is invalid.");

    const output : ActionType = {
      errors,
      name,
      description,
      uri
    };

    if(errors.length > 0)
      return output;

    const payload : EditImagePayload = {
      name,
      description,
      uri
    }

    try {
      await fetchEditImage(imageId, payload);
      queryClient.invalidateQueries({queryKey: ['images']});
      onClose();
    }
    catch(error : unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update dish";
      output.errors.push(errorMessage);
    }

    return output;
  }