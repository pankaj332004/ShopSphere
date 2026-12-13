import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import { CartContext, useAuth } from "./hooks";

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [] });
  const [cartLoading, setCartLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart({ items: [] });
      return;
    }

    setCartLoading(true);
    try {
      const res = await api.get("/cart");
      setCart(res.data?.data || { items: [] });
    } catch {
      setCart({ items: [] });
    } finally {
      setCartLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;

    async function syncCart() {
      if (!user) {
        if (active) setCart({ items: [] });
        return;
      }
      try {
        const res = await api.get("/cart");
        if (active) setCart(res.data?.data || { items: [] });
      } catch {
        if (active) setCart({ items: [] });
      }
    }

    syncCart();
    return () => {
      active = false;
    };
  }, [user]);

  const addToCart = async ({ productId, size, color, quantity = 1 }) => {
    const res = await api.post("/cart", { productId, size, color, quantity });
    setCart(res.data?.data || { items: [] });
    return res.data;
  };

  const updateQuantity = async (itemId, quantity) => {
    const res = await api.put(`/cart/${itemId}`, { quantity });
    setCart(res.data?.data || { items: [] });
    return res.data;
  };

  const removeItem = async (itemId) => {
    const res = await api.delete(`/cart/${itemId}`);
    setCart(res.data?.data || { items: [] });
    return res.data;
  };

  const clearCart = async () => {
    const res = await api.delete("/cart");
    setCart(res.data?.data || { items: [] });
    return res.data;
  };

  const cartItems = useMemo(() => cart?.items || [], [cart]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const unitPrice =
          item.product?.discountPrice ??
          item.product?.price ??
          item.price ??
          0;
        return sum + unitPrice * (item.quantity || 0);
      }, 0),
    [cartItems]
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        cartItems,
        cartCount,
        cartSubtotal,
        cartLoading,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
