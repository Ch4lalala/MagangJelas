import Image from "next/image";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word) && word !== "PT")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

export function CompanyLogo({
  name,
  path,
  large,
}: {
  name: string;
  path: string | null;
  large?: boolean;
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-clip border border-line bg-panel font-extrabold text-stone-dark tracking-[-0.03em] ${large ? "size-22 rounded-[19px] text-[33px]" : "size-14 rounded-card text-[21px]"}`}
    >
      {path ? (
        <Image
          src={path}
          alt=""
          width={large ? 88 : 56}
          height={large ? 88 : 56}
        />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
