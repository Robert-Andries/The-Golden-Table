import { ApplicationError } from "../../../common/ApplicationError";
import { hasMinLength } from "../../../common/validators";
import invalidateCatalog from "../../../communication/common/invalidateCatalog";
import fetchCreateTag from "../../../communication/dish/createTag/fetchCreateTag";

type ActionType = {
  errors: string[],
  name: string
};

export default async function createTagAction(_prevState: unknown, formData : FormData, onClose : () => void) : Promise<ActionType> {
  const errors : string[] = [];
  const name = formData.get("Name") as string;
  
  if(hasMinLength(name, 3) === false) errors.push("The name of the tag must have at least 3 characters!");

  const output = {
    errors,
    name
  };

  if(errors.length > 0) return output;

  try {
    await fetchCreateTag(name);
    void invalidateCatalog();
    onClose();
  } catch(ex : unknown) {
    if(ex instanceof ApplicationError) {
      errors.push(ex.message);
    }
    else if(ex instanceof Error) {
      errors.push(ex.message);
    }
    else {
      errors.push(`An unknown error occurred ${ex}`);
    }
  }

  return output;
}