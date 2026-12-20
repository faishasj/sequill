import { COMPARATOR, COMPARATOR_LABEL, COMPARATOR_SHORTHAND, TextComparators, withMeansComparator } from "@models";

const comparators = Object.values(COMPARATOR);

describe("COMPARATOR_LABEL", () => {
  it.each(comparators)("labels %s in words", (comparator) => {
    expect(COMPARATOR_LABEL[comparator]).toMatch(/^[a-z]+( [a-z]+)*$/);
  });

  it("uses concise wording for text comparators", () => {
    expect(COMPARATOR_LABEL[COMPARATOR.NOT_CONTAINS]).toBe("lacks");
    expect(COMPARATOR_LABEL[COMPARATOR.CONTAINS_WORD]).toBe("has word");
    expect(COMPARATOR_LABEL[COMPARATOR.NOT_CONTAINS_WORD]).toBe("lacks word");
    expect(COMPARATOR_LABEL[COMPARATOR.STARTS_WITH]).toBe("starts with");
    expect(COMPARATOR_LABEL[COMPARATOR.ENDS_WITH]).toBe("ends with");
  });
});

describe("COMPARATOR_SHORTHAND", () => {
  it.each(comparators)("is a single symbol or the inspector label for %s", (comparator) => {
    const shorthand = COMPARATOR_SHORTHAND[comparator];
    if (shorthand !== COMPARATOR_LABEL[comparator]) expect(shorthand).toMatch(/^[^a-z\s]$/i);
  });

  it("uses symbols for equality and ordering", () => {
    expect(
      [
        COMPARATOR.EQUAL_TO,
        COMPARATOR.NOT_EQUAL_TO,
        COMPARATOR.GREATER_THAN,
        COMPARATOR.LESS_THAN,
        COMPARATOR.GEQ_TO,
        COMPARATOR.LEQ_TO,
      ].map((c) => COMPARATOR_SHORTHAND[c]),
    ).toEqual(["=", "≠", ">", "<", "≥", "≤"]);
  });
});

describe("withMeansComparator", () => {
  it("offers means right after is", () => {
    expect(withMeansComparator(TextComparators).slice(0, 3)).toEqual([
      COMPARATOR.EQUAL_TO,
      COMPARATOR.MEANS,
      COMPARATOR.NOT_EQUAL_TO,
    ]);
    expect(withMeansComparator(TextComparators)).toHaveLength(TextComparators.length + 1);
  });

  it("offers means last when there's no is", () => {
    expect(withMeansComparator([COMPARATOR.CONTAINS])).toEqual([COMPARATOR.CONTAINS, COMPARATOR.MEANS]);
  });
});
