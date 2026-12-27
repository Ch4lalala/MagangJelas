import Image from "next/image";
import icon from "../../design/logo/ikon.svg";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-[9px] text-subtitle font-extrabold text-ink">
      <Image src={icon} alt="" width={28} height={28} />
      MagangJelas
    </span>
  );
}
