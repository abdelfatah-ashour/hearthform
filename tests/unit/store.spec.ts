import { expect, test } from "@playwright/test";
import { addToBag, bagCount, bagLabel, bagTotal, changeQuantity, filterProducts, formatPrice, sortProducts } from "../../store.js";

// Small literal fixture, independent of the live catalogue.
const products = [
  { id: "chair", name: "Fold Lounge Chair", maker: "Alder & Wren", category: "Seating", price: 1240 },
  { id: "table", name: "Ledger Dining Table", maker: "Coldharbour Joinery", category: "Tables", price: 2180 },
  { id: "lamp", name: "Hollis Floor Lamp", maker: "Wickstead Lighting", category: "Lighting", price: 360 },
  { id: "stool", name: "Pitch Stool", maker: "Coldharbour Joinery", category: "Seating", price: 280 },
];
const ids = (list: { id: string }[]) => list.map((p) => p.id);

test.describe("formatPrice", () => {
  test("formats whole US dollars with cents and thousands separators", () => {
    expect(formatPrice(1240)).toBe("$1,240.00");
    expect(formatPrice(280)).toBe("$280.00");
    expect(formatPrice(0)).toBe("$0.00");
  });
});

test.describe("filterProducts", () => {
  test("returns everything for the All category and an empty term", () => {
    expect(ids(filterProducts(products, { category: "All", term: "" }))).toEqual(["chair", "table", "lamp", "stool"]);
  });

  test("keeps only the chosen category, in catalogue order", () => {
    expect(ids(filterProducts(products, { category: "Seating", term: "" }))).toEqual(["chair", "stool"]);
  });

  test("matches the term against name or maker, ignoring case and outer spaces", () => {
    expect(ids(filterProducts(products, { category: "All", term: "  LAMP " }))).toEqual(["lamp"]);
    expect(ids(filterProducts(products, { category: "All", term: "coldharbour" }))).toEqual(["table", "stool"]);
  });

  test("combines category and term, and can return nothing", () => {
    expect(ids(filterProducts(products, { category: "Seating", term: "coldharbour" }))).toEqual(["stool"]);
    expect(filterProducts(products, { category: "Tables", term: "lamp" })).toEqual([]);
  });

  test("defaults to All and no term when options are missing", () => {
    expect(filterProducts(products)).toHaveLength(4);
  });
});

test.describe("sortProducts", () => {
  test("featured keeps the order it was given", () => {
    expect(ids(sortProducts(products, "featured"))).toEqual(["chair", "table", "lamp", "stool"]);
  });

  test("price-asc orders cheapest first", () => {
    expect(ids(sortProducts(products, "price-asc"))).toEqual(["stool", "lamp", "chair", "table"]);
  });

  test("price-desc orders most expensive first", () => {
    expect(ids(sortProducts(products, "price-desc"))).toEqual(["table", "chair", "lamp", "stool"]);
  });

  test("does not mutate the input and works on a filtered list", () => {
    const seating = filterProducts(products, { category: "Seating" });
    expect(ids(sortProducts(seating, "price-asc"))).toEqual(["stool", "chair"]);
    expect(ids(seating)).toEqual(["chair", "stool"]);
  });

  test("unknown modes fall back to featured order", () => {
    expect(ids(sortProducts(products, "bogus"))).toEqual(["chair", "table", "lamp", "stool"]);
  });
});

test.describe("addToBag", () => {
  test("adds a new line with quantity 1", () => {
    expect(addToBag([], "chair")).toEqual([{ id: "chair", quantity: 1 }]);
  });

  test("merges the same product into one line", () => {
    const bag = addToBag(addToBag([], "chair"), "chair");
    expect(bag).toEqual([{ id: "chair", quantity: 2 }]);
  });

  test("appends different products in the order they were added", () => {
    const bag = addToBag(addToBag(addToBag([], "lamp"), "chair"), "lamp");
    expect(bag).toEqual([
      { id: "lamp", quantity: 2 },
      { id: "chair", quantity: 1 },
    ]);
  });

  test("returns a new bag without changing the old one", () => {
    const before = [{ id: "chair", quantity: 1 }];
    addToBag(before, "chair");
    expect(before).toEqual([{ id: "chair", quantity: 1 }]);
  });
});

test.describe("changeQuantity", () => {
  const bag = [
    { id: "chair", quantity: 2 },
    { id: "lamp", quantity: 1 },
  ];

  test("increases a line by one", () => {
    expect(changeQuantity(bag, "lamp", 1)).toEqual([
      { id: "chair", quantity: 2 },
      { id: "lamp", quantity: 2 },
    ]);
  });

  test("decreases a line by one", () => {
    expect(changeQuantity(bag, "chair", -1)).toEqual([
      { id: "chair", quantity: 1 },
      { id: "lamp", quantity: 1 },
    ]);
  });

  test("removes a line when it reaches zero", () => {
    expect(changeQuantity(bag, "lamp", -1)).toEqual([{ id: "chair", quantity: 2 }]);
  });

  test("ignores ids that are not in the bag and leaves the input untouched", () => {
    expect(changeQuantity(bag, "stool", 1)).toEqual(bag);
    expect(bag).toEqual([
      { id: "chair", quantity: 2 },
      { id: "lamp", quantity: 1 },
    ]);
  });
});

test.describe("bagCount and bagTotal", () => {
  test("an empty bag has no items and costs nothing", () => {
    expect(bagCount([])).toBe(0);
    expect(bagTotal([], products)).toBe(0);
  });

  test("count sums quantities across lines", () => {
    expect(bagCount([{ id: "chair", quantity: 2 }, { id: "stool", quantity: 3 }])).toBe(5);
  });

  test("total multiplies each price by its quantity", () => {
    // 2 x 1240 (chair) + 3 x 280 (stool) = 2480 + 840
    expect(bagTotal([{ id: "chair", quantity: 2 }, { id: "stool", quantity: 3 }], products)).toBe(3320);
  });

  test("total skips lines whose product is unknown", () => {
    expect(bagTotal([{ id: "gone", quantity: 4 }, { id: "lamp", quantity: 1 }], products)).toBe(360);
  });
});

test.describe("bagLabel", () => {
  test("names the bag with its item count", () => {
    expect(bagLabel(0)).toBe("Bag, 0 items");
    expect(bagLabel(1)).toBe("Bag, 1 item");
    expect(bagLabel(2)).toBe("Bag, 2 items");
  });
});
