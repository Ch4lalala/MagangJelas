import type { Sort } from "@/db/jobs";

export const listHref = (sort: Sort, page = 1) => ({
  pathname: "/",
  query: {
    ...(sort !== "terbaru" && { urut: sort }),
    ...(page > 1 && { halaman: page }),
  },
});
