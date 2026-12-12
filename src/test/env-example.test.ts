import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe(".env.example & .gitignore hygiene (F-10)", () => {
  it("keeps .env ignored in .gitignore", () => {
    const gitignore = readFileSync(path.join(ROOT, ".gitignore"), "utf8");
    expect(gitignore).toMatch(/^\.env$/m);
    expect(gitignore).toMatch(/^\.env\.\*$/m);
    expect(gitignore).toMatch(/^!\.env\.example$/m);
  });

  it("documents all required env variables using strictly placeholder values", () => {
    const example = readFileSync(path.join(ROOT, ".env.example"), "utf8");
    expect(example).not.toContain("919483749415");
    expect(example).not.toMatch(/rzp_live_/);
    expect(example).not.toMatch(/sb_secret_/);

    const requiredKeys = [
      "SUPABASE_URL",
      "SUPABASE_PROJECT_ID",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_PUBLISHABLE_KEY",
      "VITE_SUPABASE_PROJECT_ID",
      "VITE_RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
      "VITE_WHATSAPP_NUMBER",
      "CRON_SECRET",
      "CRON_SECRET_PREVIOUS",
    ];
    for (const key of requiredKeys) {
      expect(example).toMatch(new RegExp(`^${key}=`, "m"));
    }
  });
});
