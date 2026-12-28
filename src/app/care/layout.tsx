import { Paper } from "@/components/ui";

export default function CareLayout({ children }: LayoutProps<"/care">) {
  return <Paper system="care">{children}</Paper>;
}
