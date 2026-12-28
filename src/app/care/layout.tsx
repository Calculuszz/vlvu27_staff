export default function CareLayout({ children }: LayoutProps<"/care">) {
  return (
    <div data-system="care" className="min-h-dvh bg-ground texture-care">
      {children}
    </div>
  );
}
