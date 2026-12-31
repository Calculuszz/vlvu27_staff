/**
 * Around a photo that fills its frame. With `on` the photo comes out of the
 * camera: dark at first, and then the picture shows up slowly.
 */
export function Developing({
  on,
  className = "absolute inset-0",
  children,
}: {
  on: boolean;
  /** The place of the frame, which the photo can also fill by itself. */
  className?: string;
  children: React.ReactNode;
}) {
  if (!on) return children;
  return (
    <span className={`overflow-hidden ${className}`}>
      <span className="relative block size-full motion-safe:animate-photo-out">
        <span className="relative block size-full motion-safe:animate-photo-colors">
          {children}
        </span>
        <span
          aria-hidden
          className="absolute inset-0 hidden bg-[linear-gradient(160deg,#4a3a44,#2c1f28_60%,#5a4338)] motion-safe:block motion-safe:animate-photo-film"
        />
      </span>
    </span>
  );
}
