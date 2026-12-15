import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route as AuthRoute } from "@/routes/auth";
import { Route as ResetPasswordRoute } from "@/routes/reset-password";

const mockResetPasswordForEmail = vi.fn(
  async (_email: string, _opts?: { redirectTo?: string }) => ({ data: {}, error: null }),
);
const mockGetSession = vi.fn(async () => ({ data: { session: null } }));
const mockUpdateUser = vi.fn(async (_attrs: { password: string }) => ({ data: {}, error: null }));
const mockSignOut = vi.fn(async () => ({ error: null }));

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: "/auth", search: {} }),
    Link: ({ children, to, ...props }: { children: ReactNode; to?: string }) => (
      <a href={to || "/"} {...props}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/components/site/PageShell", () => ({
  PageShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: (email: string, opts?: { redirectTo?: string }) =>
        mockResetPasswordForEmail(email, opts),
      getSession: () => mockGetSession(),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      updateUser: (attrs: { password: string }) => mockUpdateUser(attrs),
      signOut: () => mockSignOut(),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      resend: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  },
}));

describe("AuthPage password recovery flow", () => {
  beforeEach(() => {
    mockResetPasswordForEmail.mockClear();
    mockGetSession.mockReset();
    mockUpdateUser.mockClear();
    mockSignOut.mockClear();
  });

  it("provides a Forgot password? action and submits a non-enumerating recovery request", async () => {
    const AuthComp = AuthRoute.options.component!;
    vi.spyOn(AuthRoute, "useSearch").mockReturnValue({});

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthComp />
      </QueryClientProvider>,
    );

    const forgotBtn = screen.getByRole("button", { name: /forgot password/i });
    fireEvent.click(forgotBtn);

    expect(screen.getByRole("heading", { name: /reset password/i })).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/email address/i);
    fireEvent.change(emailInput, { target: { value: "patron@example.com" } });

    const submitBtn = screen.getByRole("button", { name: /send reset link/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
        "patron@example.com",
        expect.objectContaining({ redirectTo: expect.stringMatching(/\/reset-password$/) }),
      );
    });

    expect(await screen.findByText(/if an account exists for/i)).toBeInTheDocument();
  });

  it("shows uniform confirmation even if account lookup fails (prevents email enumeration)", async () => {
    mockResetPasswordForEmail.mockResolvedValueOnce({
      data: null as unknown as Record<string, never>,
      error: { message: "User not found", status: 400 } as unknown as null,
    });
    const AuthComp = AuthRoute.options.component!;
    vi.spyOn(AuthRoute, "useSearch").mockReturnValue({});

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthComp />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /forgot password/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "nonexistent@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send reset link/i }));

    expect(await screen.findByText(/if an account exists for/i)).toBeInTheDocument();
  });

  it("shows expired state when /reset-password is opened without a valid recovery session", async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    const ResetComp = ResetPasswordRoute.options.component!;

    render(
      <QueryClientProvider client={new QueryClient()}>
        <ResetComp />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: /link expired or invalid/i }),
    ).toBeInTheDocument();
  });

  it("updates password and closes recovery session when recovery token is valid", async () => {
    mockGetSession.mockResolvedValueOnce({
      data: { session: { user: { id: "user-1" } } } as unknown as { session: null },
    });
    const ResetComp = ResetPasswordRoute.options.component!;

    render(
      <QueryClientProvider client={new QueryClient()}>
        <ResetComp />
      </QueryClientProvider>,
    );

    const newPwd = await screen.findByLabelText(/^new password \*/i);
    const confirmPwd = screen.getByLabelText(/^confirm new password \*/i);
    fireEvent.change(newPwd, { target: { value: "NewStrongPass#2026" } });
    fireEvent.change(confirmPwd, { target: { value: "NewStrongPass#2026" } });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: "NewStrongPass#2026" });
    });
    expect(mockSignOut).toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: /password updated/i })).toBeInTheDocument();
  });

  it("uses method='post' on the auth form and rejects unsafe redirect targets", () => {
    const AuthComp = AuthRoute.options.component!;
    vi.spyOn(AuthRoute, "useSearch").mockReturnValue({});

    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthComp />
      </QueryClientProvider>,
    );

    const form = container.querySelector("form");
    expect(form?.getAttribute("method")).toBe("post");

    const validateSearch = AuthRoute.options.validateSearch as (s: Record<string, unknown>) => {
      redirect?: string | undefined;
    };
    expect(typeof validateSearch).toBe("function");
    expect(validateSearch({ redirect: "/track-order" })).toEqual({ redirect: "/track-order" });
    expect(validateSearch({ redirect: "//evil.example" })).toEqual({ redirect: undefined });
    expect(validateSearch({ redirect: "/\\evil.example" })).toEqual({ redirect: undefined });
    expect(validateSearch({ redirect: "javascript:alert(1)" })).toEqual({ redirect: undefined });
    expect(validateSearch({ redirect: "/ok\r\n" })).toEqual({ redirect: undefined });
  });
});
