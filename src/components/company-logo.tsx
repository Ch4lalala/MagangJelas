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
}: {
  name: string;
  path: string | null;
}) {
  return (
    <span className="flex size-14 shrink-0 items-center justify-center overflow-clip rounded-card border border-line bg-panel font-extrabold text-[21px] text-stone-dark tracking-[-0.03em]">
      {path ? (
        <Image src={path} alt="" width={56} height={56} />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
