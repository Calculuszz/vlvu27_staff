import { Notice as SharedNotice, Page } from "@/components/ui";

/** A page of the Mental Health system. Its layout sets the colors. */
export function CarePage({
  back = { href: "/care", label: "กลับไปหน้า Mental Health" },
  ...page
}: Omit<React.ComponentProps<typeof Page>, "back"> & {
  back?: { href: string; label: string };
}) {
  return <Page back={back} {...page} />;
}

export function Notice({
  main = { href: "/care", label: "กลับไปหน้าแรก" },
  ...notice
}: Omit<React.ComponentProps<typeof SharedNotice>, "main"> & {
  main?: { href: string; label: string };
}) {
  return <SharedNotice main={main} {...notice} />;
}
