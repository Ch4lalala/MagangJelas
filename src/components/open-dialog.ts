import type { MouseEvent } from "react";

// Lewat atribut HTML, supaya panelnya terbuka juga sebelum JavaScript selesai dimuat
export const openDialog = (id: string) => ({
  command: "show-modal",
  commandfor: id,
  onClick({ currentTarget }: MouseEvent) {
    // Browser lama belum mengenal atribut di atas
    if ("command" in currentTarget) return;
    (document.getElementById(id) as HTMLDialogElement).showModal();
  },
});
