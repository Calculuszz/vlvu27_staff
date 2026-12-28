"use server";

import { notFound, redirect } from "next/navigation";
import { env } from "@/env";
import { nextPage } from "@/lib/staff/next-page";
import { createClient } from "@/lib/supabase/server";
import users from "./users.json";

/** Returns an error message to show. */
export async function signInAs(_: string | undefined, form: FormData) {
  if (process.env.NODE_ENV === "production") notFound();
  const user = users.find(({ login }) => login === form.get("login"));
  if (!env.DEV_LOGIN_PASSWORD || !user) {
    return "ใส่ DEV_LOGIN_PASSWORD ใน .env.local แล้วเปิดเซิร์ฟเวอร์ใหม่";
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: `${user.login}@example.test`,
    password: env.DEV_LOGIN_PASSWORD,
  });
  if (error) return "เข้าไม่ได้ รัน pnpm db:test-users ก่อน";
  redirect(nextPage(form.get("next")));
}
