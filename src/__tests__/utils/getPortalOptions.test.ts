import { Portal } from "@models";
import { getPortalOptions, PortalOption } from "@utils";

const portal = (name: string): Portal => ({ id: `id-${name}`, name });
const portals = [portal("Shop"), portal("Boss fight"), portal("Shopkeeper")];

const describeOptions = (options: PortalOption[]) =>
  options.map((o) => (o.kind === "existing" ? o.portal.name : `+${o.name}`));

describe("getPortalOptions", () => {
  it("lists every portal in story order for a blank query, with no create row", () => {
    expect(describeOptions(getPortalOptions("", portals))).toEqual([
      "Shop",
      "Boss fight",
      "Shopkeeper",
    ]);
    expect(describeOptions(getPortalOptions("   ", portals))).toEqual([
      "Shop",
      "Boss fight",
      "Shopkeeper",
    ]);
  });

  it("returns nothing when there are no portals and the query is blank", () => {
    expect(getPortalOptions("", [])).toEqual([]);
  });

  it("offers to create a portal when nothing matches", () => {
    expect(describeOptions(getPortalOptions("Tavern", portals))).toEqual(["+Tavern"]);
  });

  it("lists matches best first, then the create row", () => {
    expect(describeOptions(getPortalOptions("sho", portals))).toEqual([
      "Shop",
      "Shopkeeper",
      "+sho",
    ]);
  });

  it("omits the create row when the query names an existing portal, ignoring case", () => {
    expect(describeOptions(getPortalOptions("shop", portals))).toEqual(["Shop", "Shopkeeper"]);
    expect(describeOptions(getPortalOptions("BOSS FIGHT", portals))).toEqual(["Boss fight"]);
  });

  it("trims the query before matching and naming", () => {
    expect(getPortalOptions("  Tavern  ", portals)).toEqual([{ kind: "new", name: "Tavern" }]);
    expect(describeOptions(getPortalOptions("  Shop ", portals))).toEqual(["Shop", "Shopkeeper"]);
  });

  it("carries the portal itself, so the caller can use its id", () => {
    const [first] = getPortalOptions("boss", portals);
    expect(first).toEqual({ kind: "existing", portal: portals[1] });
  });
});
