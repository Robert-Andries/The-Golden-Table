import { useState, type ReactNode } from "react";

import styles from "./Shop.module.css";
import searchDish from "../../common/searchDish";
import useGetAllDishes from "../../communication/dish/getAllDishes/useGetAllDishes";
import ShopDishCard from "./ShopDishCard";
import QueryError from "../../components/QueryError";
import type { Dish } from "../../types/dish";

type Props = {
  dishes: Dish[]
}

function DisplayShop({ dishes }: Readonly<Props>): ReactNode {
  const [searchTerm, setSearchTerm] = useState<string>("");
  const displayedDishes = searchDish(dishes ?? [], searchTerm);

  return (
    <>
      <div className={styles.searchContainer}>
        <input 
          type="text" 
          placeholder="Search for a delicious dish..." 
          className={styles.searchInput}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>
      <div className={styles.container}>
        {displayedDishes.map((dish) => <ShopDishCard key={dish.id} dish={dish} />)}
      </div>
    </>
  );
}

function Shop(): ReactNode {
  const { data, isPending, isError, error, refetch, isFetching } = useGetAllDishes();
  
  if (isPending) {
    return <div className={styles.loading}>Loading dishes, please wait...</div>;
  }
  if (isError) {
    return (
      <QueryError
        title="Could not load the menu"
        error={error}
        onRetry={() => refetch()}
        retrying={isFetching}
      />
    );
  }
  if (data.length === 0) {
    return <div className={styles.emptyState}>No dishes found!</div>;
  }

  return <DisplayShop dishes={data} />
}



export default Shop;
