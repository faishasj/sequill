import { filterByName } from "@utils";

const items = [{ name: "Long hall" }, { name: "Cave" }];

it("finds names containing the text, in any case", () => {
  expect(filterByName(items, " HALL ")).toEqual([items[0]]);
  expect(filterByName(items, "door")).toEqual([]);
});

it("keeps the list as it is without text", () => {
  expect(filterByName(items, "  ")).toBe(items);
});
