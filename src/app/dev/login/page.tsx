import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MainPage } from "@/components/ui";
import { UserList } from "./user-list";

export const metadata: Metadata = { title: "บัญชีทดสอบ | Vid Luv Vid U" };

/** Signs in without Google, as one of the users of `pnpm db:test-users`. */
export default function DevLoginPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <MainPage title={<h1>บัญชีทดสอบ</h1>}>
      <UserList />
    </MainPage>
  );
}
