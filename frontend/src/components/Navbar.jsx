import { Link, NavLink, useNavigate } from "react-router-dom";
import { FiShoppingBag, FiShoppingCart, FiUser, FiLogOut, FiPackage, FiGrid, FiShield } from "react-icons/fi";
import { useAuth, useCart, useToast } from "../context/hooks";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      showToast("Logged out successfully", "success");
      navigate("/");
    } catch {
      showToast("Failed to logout", "error");
    }
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo">
          <span className="brand-mark">
            <FiShoppingBag />
          </span>
          <span>ShopSphere</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            Home
          </NavLink>
          <NavLink to="/products" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            Shop
          </NavLink>
          {user && (
            <NavLink to="/orders" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <FiPackage style={{ verticalAlign: "-2px", marginRight: "5px" }} />
              My Orders
            </NavLink>
          )}
          {user && (user.role === "seller" || user.role === "admin") && (
            <NavLink to="/seller/dashboard" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <FiGrid style={{ verticalAlign: "-2px", marginRight: "5px" }} />
              Seller Hub
            </NavLink>
          )}
          {user && user.role === "admin" && (
            <NavLink to="/admin/dashboard" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <FiShield style={{ verticalAlign: "-2px", marginRight: "5px" }} />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          <Link to="/cart" className="icon-btn" aria-label="Shopping cart">
            <FiShoppingCart />
            <span>Cart</span>
            <span className="cart-badge">{cartCount}</span>
          </Link>

          {user ? (
            <>
              <Link to="/profile" className="user-pill" title="Account settings">
                <FiUser />
                <span>{user.username}</span>
                <span className="role-tag">{user.role}</span>
              </Link>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                <FiLogOut />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
