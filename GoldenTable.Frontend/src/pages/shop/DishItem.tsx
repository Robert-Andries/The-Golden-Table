import { useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import QueryError from "../../components/QueryError";

import { ApplicationError } from "../../common/ApplicationError";

import useGetDish from "../../communication/dish/getDish/useGetDish";
import placeholderImg from "../../assets/default-placeholder-food.png";
import NutritionalInformation from "../../components/NutritionalInformation";
import AddToCart from "./AddToCart";
import styles from "./DishItem.module.css";
import { formatMoney } from "../../common/orders";
import type { Dish } from "../../types/dish";

type Props = {
  dish: Dish;
};

function DisplayDishItem({ dish }: Readonly<Props>): ReactNode {
  const [selectedDishImage, setSelectedDishImage] = useState<string>(
    dish.imagesUris.at(0) || "",
  );

  function handleSelectImage(image: string) {
    if (image !== selectedDishImage) {
      setSelectedDishImage(image);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.imageContainer}>
        {dish.imagesUris.length === 0 ? (
          <img className={styles.image} src={placeholderImg} alt={dish.name} />
        ) : (
          <>
            <img
              className={styles.image}
              src={selectedDishImage}
              alt={dish.name}
            />
            <div className={styles.thumbnails}>
              {dish.imagesUris.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  aria-label={`Show ${dish.name} picture ${index + 1}`}
                  aria-pressed={image === selectedDishImage}
                  onClick={() => handleSelectImage(image)}
                  className={`${styles.thumbnail} ${image === selectedDishImage ? styles.thumbnailActive : ""}`}
                >
                  <img src={image} alt="" className={styles.thumbnailImage} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className={styles.infoSection}>
        <div className={styles.details}>
          <h1 className={styles.title}>{dish.name}</h1>
          <p className={styles.description}>{dish.description}</p>
          <div className={styles.tags}>
            {dish.tags?.map((tag) => (
              <h4 key={tag} className={styles.tag}>
                {tag}
              </h4>
            ))}
          </div>
          <h3 className={styles.price}>
            {formatMoney(dish.basePriceAmount, dish.basePriceCurrency)}
          </h3>
        </div>
        <AddToCart dish={dish} />
        <NutritionalInformation nutritional={dish.nutritionalInformation} />
      </div>
    </div>
  );
}

export default function DishItem(): ReactNode {
  const { id } = useParams<{ id: string }>();
  const { data, isPending, isError, error, refetch, isFetching } = useGetDish(id);

  if (!id) {
    throw new ApplicationError("Dish ID is missing from the URL.", 400);
  }

  if (isPending) {
    return <div className={styles.loading}>Loading dish details...</div>;
  }

  if (isError) {
    return (
      <QueryError
        title="Could not load the dish"
        error={error}
        onRetry={() => refetch()}
        retrying={isFetching}
      />
    );
  }
  return <DisplayDishItem dish={data} />;
}
