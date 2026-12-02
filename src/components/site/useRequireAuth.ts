import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

/** Sends signed-out visitors to the sign-in page, then back here. */
export function useRequireAuth(returnTo: string) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", search: { redirect: returnTo } });
  }, [loading, user, navigate, returnTo]);
  return { user, ready: !loading && !!user };
}
