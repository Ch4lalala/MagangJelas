import { expect, test } from "vitest";
import { hasSimilarName } from "./company-name.ts";

test.each([
  ["GoTo", "PT GoTo Gojek Tokopedia Tbk", true],
  ["PT Kompas Media Nusantara", "Kompas Gramedia", true],
  ["Digital Studio", "PT Digital Studio Indonesia", true],
  ["Nusa Piksel", "Toko Peniru Digital", false],
  ["Karya Digital", "PT Solusi Digital Indonesia", false],
])("nama %s dan %s mirip: %s", (one, other, isSimilar) => {
  expect(hasSimilarName(one, other)).toBe(isSimilar);
});
