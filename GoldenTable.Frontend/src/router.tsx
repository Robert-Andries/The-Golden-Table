import { createBrowserRouter } from "react-router-dom";

import RootLayout from "./pages/common/RootLayout";
import Index from "./pages/common/Index";
import DishItem from "./pages/shop/DishItem";
import RouteErrorBoundary from "./pages/common/RouteErrorBoundary";
import AdminIndex from "./pages/admin/AdminIndex";
import ManageImages from "./pages/admin/images/ManageImages";
import Shop from "./pages/shop/Shop";
import EditDish from "./pages/admin/dish/EditDish";
import AddDish from "./pages/admin/dish/AddDish";
import Tags from "./pages/admin/tags/Tags";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import {
  AdminAreaPermissions,
  ImagePermissions,
  Permissions,
  TagPermissions,
} from "./auth/permissions";
import Cart from "./pages/cart/Cart";
import MyOrders from "./pages/orders/MyOrders";
import MyOrderDetail from "./pages/orders/MyOrderDetail";
import AdminOrders from "./pages/admin/orders/AdminOrders";
import AdminOrderDetail from "./pages/admin/orders/AdminOrderDetail";

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Index /> },
      {
        path: "shop",
        children: [
          { index: true, element: <Shop /> },
          { path: ":id", element: <DishItem /> },
        ],
      },
      { path: "cart", element: <Cart /> },
      {
        path: "orders",
        element: <ProtectedRoute permission={Permissions.ViewOwnOrders} />,
        children: [
          { index: true, element: <MyOrders /> },
          { path: ":id", element: <MyOrderDetail /> },
        ],
      },
      {
        path: "admin",
        // Each page asks for the permission its API calls need, not for an "admin" role:
        // the API only ever checks these permissions
        element: <ProtectedRoute permissions={AdminAreaPermissions} />,
        children: [
          { index: true, element: <AdminIndex /> },
          {
            path: "edit/:id",
            element: <ProtectedRoute permission={Permissions.EditDish}><EditDish /></ProtectedRoute>,
          },
          {
            path: "add",
            element: <ProtectedRoute permission={Permissions.CreateDish}><AddDish /></ProtectedRoute>,
          },
          {
            path: "images",
            element: <ProtectedRoute permissions={ImagePermissions}><ManageImages /></ProtectedRoute>,
          },
          {
            path: "tags",
            element: <ProtectedRoute permissions={TagPermissions}><Tags /></ProtectedRoute>,
          },
          {
            path: "orders",
            children: [
              {
                index: true,
                element: <ProtectedRoute permission={Permissions.GetAllOrders}><AdminOrders /></ProtectedRoute>,
              },
              {
                path: ":id",
                element: <ProtectedRoute permission={Permissions.GetOrderById}><AdminOrderDetail /></ProtectedRoute>,
              },
            ],
          },
        ],
      },
    ],
  },
]);

export default router;
