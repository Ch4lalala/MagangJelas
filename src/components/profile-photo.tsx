import { initials } from "@/lib/initials";

export function ProfilePhoto({
  name,
  url,
}: {
  name: string;
  url?: string | null;
}) {
  return (
    <span className="relative flex size-10 shrink-0 items-center justify-center overflow-clip rounded-full bg-stone-dark font-bold text-panel text-small">
      <span aria-hidden>{initials(name) || name[0]}</span>
      {url && (
        // biome-ignore lint/performance/noImgElement: fotonya kecil dan sudah dilayani Google
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  );
}
