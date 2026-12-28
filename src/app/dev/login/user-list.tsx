"use client";

import { useActionState } from "react";
import { signOut } from "@/app/login/actions";
import { ErrorText, plainButton, quietButton } from "@/components/ui";
import { signInAs } from "./actions";
import users from "./users.json";

export function UserList() {
  const [problem, signIn, busy] = useActionState(signInAs, undefined);
  return (
    <>
      <p>มีเฉพาะตอนพัฒนา ใช้กับ Supabase ในเครื่องเท่านั้น</p>
      <form action={signIn} className="mt-4 flex flex-col gap-2">
        <div role="alert" className="flex empty:hidden">
          {problem && <ErrorText>{problem}</ErrorText>}
        </div>
        {users.map(({ login, name, department }) => (
          <button
            key={login}
            name="login"
            value={login}
            disabled={busy}
            className={plainButton}
          >
            {name}
            {department && ` (ฝ่าย ${department})`}
          </button>
        ))}
      </form>
      <form action={signOut} className="mt-2 self-center">
        <button className={quietButton}>ออกจากระบบ</button>
      </form>
    </>
  );
}
