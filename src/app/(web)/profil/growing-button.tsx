import { IconPlus } from "@tabler/icons-react";

// Bagian yang memanjang melayang di atas tombolnya, jadi tidak mendorong isi lain
export const growingButton = (
  text: string,
  grows: "left" | "right" = "left",
) => ({
  "aria-label": text,
  className:
    "group relative size-8 shrink-0 cursor-pointer outline-none! after:absolute after:-inset-1.5",
  children: (
    <span
      className={`absolute inset-y-0 flex w-max items-center rounded-pill border border-stone bg-panel px-1.5 outline-ink outline-offset-2 group-focus-visible:outline-2 ${grows === "left" ? "right-0" : "left-0"}`}
    >
      <IconPlus size={18} aria-hidden />
      <span
        aria-hidden
        className="grid grid-cols-[0fr] font-bold text-small opacity-0 transition-[grid-template-columns,opacity] duration-open ease-smooth can-hover:group-hover:grid-cols-[1fr] can-hover:group-hover:opacity-100 can-hover:group-focus-visible:grid-cols-[1fr] can-hover:group-focus-visible:opacity-100"
      >
        <span className="overflow-hidden whitespace-nowrap">
          <span className="pr-1.5 pl-1">{text}</span>
        </span>
      </span>
    </span>
  ),
});
