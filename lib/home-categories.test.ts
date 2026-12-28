import { describe, expect, it } from "vitest";
import { HOME_CATEGORY_CARDS } from "./home-categories";

describe("home category cards", () => {
  it("groups barber, locks and coloration under the requested cards", () => {
    expect(HOME_CATEGORY_CARDS.find((card) => card.name === "Coiffure homme")?.categories)
      .toContain("Barber");
    expect(HOME_CATEGORY_CARDS.find((card) => card.name === "Tresses africaines")?.categories)
      .toContain("Locks");
    expect(HOME_CATEGORY_CARDS.find((card) => card.name === "Maquillage")?.categories)
      .toContain("Coloration");
  });

  it("uses a distinct image for every displayed category", () => {
    expect(new Set(HOME_CATEGORY_CARDS.map((card) => card.image)).size)
      .toBe(HOME_CATEGORY_CARDS.length);
  });
});
