import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import AdminDashboardPage from "./pages/AdminDashboardPage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import SignupPage from "./pages/SignupPage.jsx";
import ProductsPage from "./pages/ProductsPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import AddressesPage from "./pages/AddressesPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import OrderDetailsPage from "./pages/OrderDetailsPage.jsx";
import OrdersPage from "./pages/OrdersPage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import StorefrontLayout from "./components/StorefrontLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import ProductDetailsPage from "./pages/ProductDetailsPage.jsx";
import {
  AboutPage,
  NotFoundPage,
  PrivacyPage,
  SupportInfoPage,
  TermsPage,
} from "./pages/StorefrontInfoPages.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/cart" element={<CartPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/addresses" element={<AddressesPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:id" element={<OrderDetailsPage />} />
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/orders" element={<OrdersPage admin />} />
        </Route>
        <Route path="/chat" element={<ChatPage />} />
      </Route>
      <Route element={<StorefrontLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductDetailsPage />} />
        <Route path="/support" element={<SupportInfoPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
function RequireAdmin() {
  const { user } = useAuth();
  return user?.role === "admin" ? (
    <Outlet />
  ) : (
    <Navigate to="/products" replace />
  );
}
