import Image from "next/image";
import { mainButton, quietButton } from "./ui";

/** Both post to src/app/login/google/route.ts. */
const google = { action: "/login/google", method: "post" };

export function GoogleButton({
  next,
  ...form
}: { next: string } & React.ComponentProps<"form">) {
  return (
    <form {...google} {...form}>
      <input type="hidden" name="next" value={next} />
      <button type="submit" className={`${mainButton} w-full`}>
        <Image src="/icons/google.svg" alt="" width={24} height={24} />
        เข้าสู่ระบบด้วย Google
      </button>
    </form>
  );
}

/** Signs out first, then lets people choose from all their Google accounts. */
export function OtherAccountButton({ main = false }: { main?: boolean }) {
  return (
    <form {...google} className={main ? "w-full" : undefined}>
      <input type="hidden" name="another" value="1" />
      <button
        type="submit"
        className={main ? `${mainButton} w-full` : quietButton}
      >
        ใช้บัญชีอื่น
      </button>
    </form>
  );
}
