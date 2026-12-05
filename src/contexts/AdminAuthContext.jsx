import React, { createContext, useContext, useState, useEffect } from "react";
// supabase-js is imported on demand (#20); `loading` stays true until the session is restored,
// so protected routes never redirect or show privileged content before auth is known.
import { getSupabase, withRetry } from "../lib/lazySupabase";

const AdminAuthContext = createContext();

export const AdminAuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Role lấy từ DB; gắn với userId để không dùng nhầm role của phiên trước
  const [profile, setProfile] = useState({ userId: null, role: null });

  // Restore the session, then follow auth changes: one subscription, removed on unmount
  useEffect(() => {
    let cancelled = false;
    let subscription = null;

    (async () => {
      try {
        const supabase = await withRetry(getSupabase);
        if (cancelled) return;
        const { data: { session } } = await supabase.auth.getSession();
        if (cancelled) return;
        setUser(session?.user ?? null);
        ({ data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
          setUser(nextSession?.user ?? null);
        }));
      } catch (err) {
        console.error("Session check error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  const userId = user?.id ?? null;

  // Không gọi supabase trong callback onAuthStateChange (dễ deadlock) nên tách effect
  useEffect(() => {
    if (!userId) {
      setProfile({ userId: null, role: null });
      return;
    }
    let cancelled = false;
    const loadRole = async () => {
      let role = null; // lỗi hoặc không có dòng = không có quyền
      try {
        const supabase = await getSupabase();
        const { data, error: roleError } = await supabase
          .from("profiles")
          .select("role")
          .eq("user_id", userId)
          .maybeSingle();
        if (roleError) throw roleError;
        role = data?.role ?? null;
      } catch (err) {
        console.error("Role check error:", err);
      }
      if (!cancelled) setProfile({ userId, role });
    };
    loadRole();
    return () => { cancelled = true; };
  }, [userId]);

  const roleLoading = !!userId && profile.userId !== userId;
  const role = roleLoading ? null : profile.role;
  const isAdmin = !!userId && role === "admin";
  const isTrader = isAdmin || (!!userId && role === "trader");
  // Cán bộ xử lý phản ánh: chỉ vào được /admin/phan-anh
  const isReportStaff = isAdmin || (!!userId && role === "officer");

  const login = async (email, password) => {
    setError(null);
    setLoading(true);
    try {
      const supabase = await getSupabase();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return false;
      }

      setUser(data.user);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setError(null);
    setLoading(true);
    try {
      const supabase = await getSupabase();
      await supabase.auth.signOut();
      setUser(null);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminAuthContext.Provider value={{ user, role, loading: loading || roleLoading, error, login, logout, isLoggedIn: !!user, isAdmin, isTrader, isReportStaff }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }
  return context;
};
