import { Portal } from "@models";
import { fuzzyFilter } from "./fuzzyFilter";

export type PortalOption =
  | { kind: "existing"; portal: Portal }
  | { kind: "new"; name: string };

/** Offer creation for a non-blank query unless it already names a portal (case-insensitive). */
export const getPortalOptions = (query: string, portals: Portal[]): PortalOption[] => {
  const name = query.trim();
  const options: PortalOption[] = fuzzyFilter(name, portals, (p) => p.name).map(
    (portal) => ({ kind: "existing", portal }),
  );
  const taken = portals.some((p) => p.name.trim().toLowerCase() === name.toLowerCase());
  if (name && !taken) options.push({ kind: "new", name });
  return options;
};
