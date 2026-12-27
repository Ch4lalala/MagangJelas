import { expect, test } from "vitest";
import en from "../../messages/en.json";
import id from "../../messages/id.json";

function keys(messages: object, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object"
      ? keys(value, `${prefix}${key}.`)
      : `${prefix}${key}`,
  );
}

test("kedua bahasa punya teks yang sama lengkapnya", () => {
  expect(keys(en).sort()).toEqual(keys(id).sort());
});
