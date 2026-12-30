import Image from "next/image";
import { initials } from "@/lib/initials";

export function CompanyLogo({
  name,
  path,
  size = 56,
}: {
  name: string;
  path: string | null;
  size?: number;
}) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: (size * 3) / 14,
        fontSize: (size * 3) / 8,
      }}
      className="flex shrink-0 items-center justify-center overflow-clip border border-line bg-panel font-extrabold text-stone-dark leading-none tracking-[-0.03em]"
    >
      {path ? (
        <Image
          src={path}
          alt=""
          width={size}
          height={size}
          className="size-full object-contain"
        />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
