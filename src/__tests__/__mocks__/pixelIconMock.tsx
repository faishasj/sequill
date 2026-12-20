import React from "react";

// pixelarticons ships untranspiled ESM; every named glyph resolves to a bare <svg>.
const Glyph = (props: React.SVGProps<SVGSVGElement>) => <svg {...props} />;

module.exports = new Proxy(
  {},
  { get: (_target, name) => (name === "__esModule" ? false : Glyph) },
);
