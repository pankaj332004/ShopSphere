import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";
import { AuthContext } from "./hooks";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get("/auth/me");
      setUser(res.data?.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initAuth() {
      try {
        const res = await api.get("/auth/me");
        if (active) setUser(res.data?.data?.user || null);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    initAuth();
    return () => {
      active = false;
    };
  }, []);

  const login = async (credentials) => {
    const res = await api.post("/auth/login", credentials);
    const loggedInUser = res.data?.data || null;
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload) => {
    const res = await api.post("/auth/register", payload);
    const createdUser = res.data?.data || null;
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
  };

  const updateProfile = async (payload) => {
    const res = await api.patch("/users/me", payload);
    const updatedUser = res.data?.data || null;
    if (updatedUser) {
      setUser(updatedUser);
    }
    return updatedUser;
  };

  const changePassword = async (payload) => {
    const res = await api.patch("/users/change-password", payload);
    const updatedUser = res.data?.data || null;
    if (updatedUser) {
      setUser(updatedUser);
    }
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
