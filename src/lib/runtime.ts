/** Runtime helpers shared by tests, the Run tab and story exports. */

export type RuntimeVariable = {
  id: string;
  type: string; // "TEXT" | "NUMBER" | "BOOLEAN" | "LIST" | "MAP" | "BUTTON" | "NODE"
  valueType?: string;
  value: any;
};

export type RuntimeVariableMap = Record<string, RuntimeVariable>;

export type RuntimeCondition = {
  variable?: string;
  /** Entry key on a map, with `{{id}}` placeholders. */
  key?: string;
  comparator?: string;
  value?: any;
  function?: string;
  /** A Text node's condition on `response` selecting a link: only a click on that link holds it. */
  choice?: boolean;
  /** `MEANS` only: how similar in meaning, in percent, the text must be to the phrase. */
  threshold?: number;
  /** Set by the engine while it matches a reply: the condition holds or not without being evaluated. */
  holds?: boolean;
  connective?: string;
};

export type RuntimeAction = {
  variable: string;
  /** Entry key on a map, with `{{id}}` placeholders. */
  key?: string;
  action: string;
  value: any;
  /** `RANDOM` on a Number: the inclusive upper end. */
  to?: any;
  /** Sound actions: the sound's id. */
  sound?: string;
};

/** Display separators and empty text for Lists. */
export type RuntimeListFormat = { separator: string; lastSeparator: string; empty: string };

/** Display rounding, thousands separator and decimal mark for Numbers. */
export type RuntimeNumberFormat = { decimals?: number; thousands: string; decimalMark: string };

/** Display key/entry separators and empty text for Maps. */
export type RuntimeMapFormat = { keySeparator: string; separator: string; empty: string };

export type RuntimeDisplay = { list: RuntimeListFormat; number: RuntimeNumberFormat; map: RuntimeMapFormat };

/** Clamps for Number variables and Number maps' entries, keyed by variable id. */
export type RuntimeBounds = Record<string, { min?: number; max?: number }>;

/**
 * Optional run dependencies; `call` throws for missing or failed functions, `similarity` returns null
 * without a model.
 */
export type RuntimeHost = {
  random?: () => number;
  call?: (name: string, args: any[], variables: RuntimeVariableMap) => any;
  onError?: (message: string) => void;
  similarity?: (text: string, phrases: string[]) => number[] | null;
};

/** HTML runs with variable placeholders and first-match (or random) conditional branches. */
export type RuntimeContent = (
  | string
  | { branches: { requires: RuntimeCondition[]; content: RuntimeContent }[]; random?: boolean }
)[];

export type RuntimeActionGroup = {
  actions: RuntimeAction[];
  conditions?: RuntimeCondition[];
};

/** Embedded via `.toString()`; no external references or module-level helpers. */
export const createRuntimeScope = (host?: RuntimeHost) => {
  const random = host && host.random ? host.random : Math.random;
  const report = (message: string) => {
    if (host && host.onError) host.onError(message);
  };

  const FAILED = {};

  /** A script function's result; `FAILED`, and reported, when it's missing or throws. */
  const callFunction = (name: string, args: any[], variables: RuntimeVariableMap): any => {
    if (!host || !host.call) {
      report(`No function named “${name}”`);
      return FAILED;
    }
    try {
      return host.call(name, args, variables);
    } catch (e) {
      report(e instanceof Error ? e.message : String(e));
      return FAILED;
    }
  };

  const TYPE_NOUN: Record<string, string> = {
    TEXT: "text",
    NUMBER: "a number",
    BOOLEAN: "true or false",
    LIST: "a list of text",
  };

  /** Whether `value` can be stored in a variable of `type`; a map's entries must all be `valueType`. */
  const isValueOfType = (value: any, type: string, valueType?: string): boolean => {
    switch (type) {
      case "TEXT":
      case "NODE":
        return typeof value === "string";
      case "NUMBER":
        return typeof value === "number" && isFinite(value);
      case "BOOLEAN":
        return typeof value === "boolean";
      case "LIST":
        return Array.isArray(value) && value.every((item: any) => typeof item === "string");
      case "MAP":
        return (
          !!value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          Object.keys(value).every((k: string) => isValueOfType(value[k], valueType || "TEXT"))
        );
    }
    return false;
  };

  /** An integer from `a` to `b` inclusive, either way round; NaN when no integer lies between them. */
  const randomInt = (a: number, b: number): number => {
    const lo = Math.ceil(Math.min(a, b));
    const hi = Math.floor(Math.max(a, b));
    if (!(lo <= hi)) return NaN;
    return lo + Math.floor(random() * (hi - lo + 1));
  };

  const hasEntry = (map: any, key: string): boolean =>
    Object.prototype.hasOwnProperty.call(map, key);

  /** A map entry as a variable of the map's value type; a key never set reads as that type's default. */
  const getEntry = (map: RuntimeVariable, key: string): RuntimeVariable => {
    let value: any = "";
    if (hasEntry(map.value, key)) value = map.value[key];
    else if (map.valueType === "NUMBER") value = 0;
    else if (map.valueType === "BOOLEAN") value = false;
    else if (map.valueType === "LIST") value = [];
    return { id: map.id, type: map.valueType || "TEXT", value: value };
  };

  /** Define own properties so `__proto__` is an ordinary map key; undefined removes a key. */
  const withEntry = (map: any, key: string, value: any): any => {
    const next = {};
    const define = (k: string, v: any) =>
      Object.defineProperty(next, k, { value: v, writable: true, enumerable: true, configurable: true });
    let found = false;
    Object.keys(map).forEach((k: string) => {
      if (k !== key) define(k, map[k]);
      else {
        found = true;
        if (value !== undefined) define(k, value);
      }
    });
    if (!found && value !== undefined) define(key, value);
    return next;
  };

  /** Without display formatting, use bare commas so `trueValue` can round-trip the list. */
  const joinList = (items: any[], list?: RuntimeListFormat): string => {
    if (!list) return items.join(",");
    if (!items.length) return list.empty;
    if (items.length === 1) return `${items[0]}`;
    return items.slice(0, -1).join(list.separator) + list.lastSeparator + items[items.length - 1];
  };

  /** Shift the written exponent to avoid multiplication rounding errors (e.g. 1.005). */
  const shiftDecimal = (n: number, places: number): number => {
    const [mantissa, exponent] = String(n).split("e");
    return Number(mantissa + "e" + (Number(exponent || 0) + places));
  };

  const writtenDecimals = (n: number): number => {
    const [mantissa, exponent] = String(n).split("e");
    return (mantissa.split(".")[1] || "").length - Number(exponent || 0);
  };

  /** Format for display; keep JavaScript notation for non-decimal values. */
  const formatNumber = (n: number, number: RuntimeNumberFormat): string => {
    let value = n;
    // A number already written within the places has nothing to round, and shifting it could
    // only add floating-point error (100000000000000.02 would read …03).
    if (typeof number.decimals === "number" && isFinite(value) && writtenDecimals(value) > number.decimals) {
      const rounded = shiftDecimal(Math.round(shiftDecimal(Math.abs(value), number.decimals)), -number.decimals);
      value = value < 0 && rounded !== 0 ? -rounded : rounded;
    }
    const text = String(value);
    const parts = text.match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!parts) return text;
    const whole = number.thousands ? parts[2].replace(/\B(?=(\d{3})+(?!\d))/g, () => number.thousands) : parts[2];
    return parts[1] + whole + (parts[3] ? number.decimalMark + parts[3] : "");
  };

  const formatValue = (value: any, type: string | undefined, display?: RuntimeDisplay): string => {
    if (Array.isArray(value)) return joinList(value, display && display.list);
    if (display && type === "NUMBER" && typeof value === "number") return formatNumber(value, display.number);
    return `${value ?? ""}`;
  };

  /** Without display formats, map entries read as `key: value, …`. */
  const format = (variable: RuntimeVariable, display?: RuntimeDisplay): string => {
    const value = variable.value;
    if (variable.type === "MAP") {
      const keys = Object.keys(value);
      if (!display) return keys.map((k: string) => `${k}: ${formatValue(value[k], variable.valueType)}`).join(", ");
      if (!keys.length) return display.map.empty;
      return keys
        .map((k: string) => k + display.map.keySeparator + formatValue(value[k], variable.valueType, display))
        .join(display.map.separator);
    }
    return formatValue(value, variable.type, display);
  };

  /** `id`, `mapId.key` (literal key) or `mapId[keyId]` (key from a variable's value). */
  const resolve = (ref: string, variables: RuntimeVariableMap): RuntimeVariable | undefined => {
    if (variables[ref]) return variables[ref];
    const match = ref.match(/^([^.[\]]+)(?:\.(.+)|\[([^[\]]+)\])$/);
    if (!match) return undefined;
    const map = variables[match[1]];
    if (!map || map.type !== "MAP") return undefined;
    if (match[2] !== undefined) return getEntry(map, match[2]);
    const keyVariable = variables[match[3]];
    return keyVariable ? getEntry(map, format(keyVariable)) : undefined;
  };

  /**
   * Pass `display` only for reader-facing text; keys and condition/action values must be independent of
   * story formatting.
   */
  const getContent = (content: string, variables: RuntimeVariableMap, display?: RuntimeDisplay): string =>
    content.replace(/{{(.*?)}}/g, (match: string, p1: string) => {
      const variable = resolve(p1, variables);
      return variable ? format(variable, display) : match;
    });

  /** Escape inserted variable values and convert their newlines to `<br>`. */
  const getHtmlContent = (content: string, variables: RuntimeVariableMap, display?: RuntimeDisplay): string =>
    content.replace(/{{(.*?)}}/g, (match: string, p1: string) => {
      const variable = resolve(p1, variables);
      if (!variable) return match;
      return format(variable, display)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
        .replace(/\r?\n/g, "<br>");
    });

  const FUNCTIONS: Record<string, { arity: number; call: (args: number[]) => number }> = {
    min: { arity: -1, call: (args) => Math.min.apply(null, args) },
    max: { arity: -1, call: (args) => Math.max.apply(null, args) },
    round: { arity: 1, call: (args) => Math.round(args[0]) },
    floor: { arity: 1, call: (args) => Math.floor(args[0]) },
    ceil: { arity: 1, call: (args) => Math.ceil(args[0]) },
    abs: { arity: 1, call: (args) => Math.abs(args[0]) },
    random: { arity: 2, call: (args) => randomInt(args[0], args[1]) },
  };

  /**
   * Parse number expressions with variable reads and script calls. Blank is 0; throws the first syntax
   * error.
   */
  const parseExpression = (
    text: string,
    read: (ref: string) => number,
    callScript: (name: string, args: number[]) => number,
  ): number => {
    let i = 0;
    const fail = (message: string): never => {
      throw new Error(message);
    };
    const peek = (): string | undefined => {
      while (i < text.length && /\s/.test(text[i])) i++;
      return i < text.length ? text[i] : undefined;
    };
    const expect = (c: string) => {
      const next = peek();
      if (next !== c) fail(next === undefined ? `Missing “${c}”` : `Expected “${c}” but found “${next}”`);
      i++;
    };
    const primary = (): number => {
      const c = peek();
      if (c === undefined) return fail("Ends too soon");
      if (c === "(") {
        i++;
        const value = sum();
        expect(")");
        return value;
      }
      if (c === "-") {
        i++;
        return -primary();
      }
      if (text.startsWith("{{", i)) {
        const end = text.indexOf("}}", i);
        if (end < 0) return fail("Missing “}}”");
        const ref = text.slice(i + 2, end);
        i = end + 2;
        return read(ref);
      }
      const rest = text.slice(i);
      const number = /^(\d+(\.\d*)?|\.\d+)/.exec(rest);
      if (number) {
        i += number[0].length;
        return Number(number[0]);
      }
      const name = /^[A-Za-z_]\w*/.exec(rest);
      if (name) {
        i += name[0].length;
        const fn = Object.prototype.hasOwnProperty.call(FUNCTIONS, name[0]) ? FUNCTIONS[name[0]] : undefined;
        expect("(");
        const args: number[] = [];
        if (peek() !== ")") {
          args.push(sum());
          while (peek() === ",") {
            i++;
            args.push(sum());
          }
        }
        expect(")");
        if (!fn) return callScript(name[0], args);
        if (fn.arity >= 0 ? args.length !== fn.arity : args.length === 0)
          fail(`${name[0]}() takes ${fn.arity === 1 ? "1 number" : fn.arity > 0 ? `${fn.arity} numbers` : "at least 1 number"}`);
        return fn.call(args);
      }
      return fail(`Unexpected “${c}”`);
    };
    const product = (): number => {
      let value = primary();
      for (;;) {
        const c = peek();
        if (c !== "*" && c !== "/" && c !== "%") return value;
        i++;
        const right = primary();
        value = c === "*" ? value * right : c === "/" ? value / right : value % right;
      }
    };
    const sum = (): number => {
      let value = product();
      for (;;) {
        const c = peek();
        if (c !== "+" && c !== "-") return value;
        i++;
        const right = product();
        value = c === "+" ? value + right : value - right;
      }
    };
    if (peek() === undefined) return 0;
    const value = sum();
    const left = peek();
    if (left !== undefined) fail(`Unexpected “${left}”`);
    return value;
  };

  /** NaN for invalid expressions, non-numeric reads or failed/non-numeric script calls. */
  const evaluateExpression = (text: string, variables: RuntimeVariableMap): number => {
    try {
      return parseExpression(
        text,
        (ref: string) => {
          const variable = resolve(ref, variables);
          return variable && variable.type !== "BOOLEAN" ? Number(format(variable)) : NaN;
        },
        (name: string, args: number[]) => {
          const result = callFunction(name, args, variables);
          if (result === FAILED) return NaN;
          if (isValueOfType(result, "NUMBER")) return result;
          report(`${name}() must return a number`);
          return NaN;
        },
      );
    } catch (e) {
      return NaN;
    }
  };

  /** Return the first syntax or unknown-function error, or null. */
  const getExpressionError = (text: string, scriptFunctions?: string[]): string | null => {
    try {
      parseExpression(
        text,
        () => 0,
        (name: string) => {
          if (!scriptFunctions || scriptFunctions.indexOf(name) === -1) throw new Error(`Unknown function “${name}”`);
          return 0;
        },
      );
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  };

  const trueValue = (
    value: any,
    type: string,
    variables: RuntimeVariableMap,
  ): any => {
    let result = value;
    if (typeof result === "string") {
      if (type === "NUMBER") return evaluateExpression(result, variables);
      result = getContent(result, variables);
      switch (type) {
        case "BOOLEAN":
          result = result === "true";
          break;
        case "LIST":
          result = result.split(",");
          break;
      }
    }
    return result;
  };

  /** How similar `text` is to each phrase in meaning (-1 to 1), or null when there's no model. */
  const similarity = (text: string, phrases: string[]): number[] | null => {
    if (!host || !host.similarity) return null;
    try {
      return host.similarity(text, phrases);
    } catch (e) {
      report(e instanceof Error ? e.message : String(e));
      return null;
    }
  };

  const collapse = (text: string): string => text.replace(/\s+/g, " ").trim();

  const getPhrase = (condition: RuntimeCondition, variables: RuntimeVariableMap): string =>
    typeof condition.value === "string" ? collapse(getContent(condition.value, variables)) : "";

  const getPhrases = (conditions: RuntimeCondition[], variables: RuntimeVariableMap): string[] => {
    const phrases: string[] = [];
    conditions.forEach((c) => {
      const phrase = getPhrase(c, variables);
      if (phrase && phrases.indexOf(phrase) < 0) phrases.push(phrase);
    });
    return phrases;
  };

  /**
   * The closest phrase that reaches `threshold` percent; without a model, the first equal once
   * normalised. Blank text matches none, though a transformer scores it above its threshold.
   */
  const closestPhrase = (
    text: string,
    phrases: string[],
    threshold: number,
    normalise: (text: string) => string = collapse,
  ): string | null => {
    if (!text || !phrases.length) return null;
    const scores = similarity(text, phrases);
    if (!scores) {
      const same = phrases.filter((phrase) => normalise(phrase) === normalise(text));
      return same.length ? same[0] : null;
    }
    let best = -1;
    for (let i = 0; i < phrases.length; i++) {
      if (scores[i] * 100 >= threshold && (best < 0 || scores[i] > scores[best])) best = i;
    }
    return best < 0 ? null : phrases[best];
  };

  /**
   * `means` conditions on the same variable or entry compete across `alternatives`; only the closest
   * phrase's hold. Scores nothing until one is reached.
   */
  const createMeaningTest = (alternatives: RuntimeCondition[][], variables: RuntimeVariableMap) => {
    const closest: Record<string, string | null> = {};
    const targetOf = (c: RuntimeCondition): string =>
      JSON.stringify([c.variable, c.key === undefined ? "" : getContent(c.key, variables)]);
    return (condition: RuntimeCondition, text: string): boolean => {
      const target = targetOf(condition);
      if (closest[target] === undefined) {
        const rivals: RuntimeCondition[] = [];
        alternatives.forEach((conditions) =>
          (conditions || []).forEach((c) => {
            if (c.comparator === "MEANS" && targetOf(c) === target) rivals.push(c);
          }),
        );
        closest[target] = closestPhrase(collapse(text), getPhrases(rivals, variables), condition.threshold);
      }
      return closest[target] !== null && getPhrase(condition, variables) === closest[target];
    };
  };

  const compare = (
    target: RuntimeVariable,
    condition: RuntimeCondition,
    variables: RuntimeVariableMap,
    isMeant: (condition: RuntimeCondition, text: string) => boolean,
  ): boolean => {
    if (condition.comparator === "MEANS") return target.type === "TEXT" && isMeant(condition, target.value);
    let v1 = target.value;
    let v2 = trueValue(condition.value, target.type, variables);
    // A reply has its whitespace collapsed, so a newline in the value matches a space in the reply.
    if (condition.variable === "response" && typeof v1 === "string" && typeof v2 === "string") {
      v1 = v1.replace(/\s+/g, " ");
      v2 = v2.replace(/\s+/g, " ");
    }
    if (target.type === "NUMBER" && !isFinite(v2)) return false;
    try {
      switch (condition.comparator) {
        case "EQUAL_TO":
          return v1 === v2;
        case "NOT_EQUAL_TO":
          return v1 !== v2;
        case "GREATER_THAN":
          return v1 > v2;
        case "LESS_THAN":
          return v1 < v2;
        case "GEQ_TO":
          return v1 >= v2;
        case "LEQ_TO":
          return v1 <= v2;
        case "CONTAINS":
          if (Array.isArray(v1)) {
            // List variable: the comparison value is a string element, not a list.
            const item =
              typeof condition.value === "string"
                ? getContent(condition.value, variables)
                : condition.value;
            return v1.includes(item);
          }
          return v1.includes(v2);
        case "NOT_CONTAINS":
          if (Array.isArray(v1)) {
            const item =
              typeof condition.value === "string"
                ? getContent(condition.value, variables)
                : condition.value;
            return !v1.includes(item);
          }
          return !v1.includes(v2);
        case "CONTAINS_WORD":
          return v1.split(" ").includes(v2);
        case "NOT_CONTAINS_WORD":
          return !v1.split(" ").includes(v2);
        case "STARTS_WITH":
          return v1.startsWith(v2);
        case "ENDS_WITH":
          return v1.endsWith(v2);
      }
    } catch (e) {
      console.error(`Error from Sequill: condition cannot be evaluated (${e})`);
    }
    return false;
  };

  const met = (
    condition: RuntimeCondition,
    variables: RuntimeVariableMap,
    isMeant = createMeaningTest([[condition]], variables),
  ): boolean => {
    if (condition.holds !== undefined) return condition.holds;
    if (condition.function !== undefined) {
      if (!condition.function) return false;
      const result = callFunction(condition.function, [], variables);
      if (result !== FAILED && typeof result !== "boolean") report(`${condition.function}() must return true or false`);
      return result === true;
    }
    const variable = variables[condition.variable];
    if (!variable) return false;
    if (variable.type !== "MAP") return compare(variable, condition, variables, isMeant);
    if (condition.key === undefined) return false;
    const key = getContent(condition.key, variables);
    if (condition.comparator === "EXISTS") return hasEntry(variable.value, key);
    if (condition.comparator === "NOT_EXISTS") return !hasEntry(variable.value, key);
    return compare(getEntry(variable, key), condition, variables, isMeant);
  };

  /** AND binds more tightly than OR. */
  const meets = (
    conditions: RuntimeCondition[],
    variables: RuntimeVariableMap,
    isMeant = createMeaningTest([conditions], variables),
  ): boolean => {
    if (!conditions || conditions.length === 0) return true;
    const groups: RuntimeCondition[][] = [[conditions[0]]];
    for (let i = 1; i < conditions.length; i++) {
      if (conditions[i].connective === "OR") {
        groups.push([conditions[i]]);
      } else {
        groups[groups.length - 1].push(conditions[i]);
      }
    }
    for (const group of groups) {
      if (group.every((c: RuntimeCondition) => met(c, variables, isMeant))) return true;
    }
    return false;
  };

  /** Render the first matching conditional branch (random when enabled); no match renders nothing. */
  const renderContent = (content: RuntimeContent, variables: RuntimeVariableMap, display?: RuntimeDisplay): string =>
    content
      .map((part) => {
        if (typeof part === "string") return getHtmlContent(part, variables, display);
        const isMeant = createMeaningTest(part.branches.map((b) => b.requires), variables);
        const matching: { requires: RuntimeCondition[]; content: RuntimeContent }[] = [];
        for (let i = 0; i < part.branches.length; i++) {
          if (!meets(part.branches[i].requires, variables, isMeant)) continue;
          if (!part.random) return renderContent(part.branches[i].content, variables, display);
          matching.push(part.branches[i]);
        }
        if (!matching.length) return "";
        return renderContent(matching[Math.floor(random() * matching.length)].content, variables, display);
      })
      .join("");

  const shuffle = (items: any[]): any[] => {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const swap = result[i];
      result[i] = result[j];
      result[j] = swap;
    }
    return result;
  };

  /** A Number action's result, before bounds; NaN when the action doesn't apply. */
  const numberResult = (current: number, action: RuntimeAction, variables: RuntimeVariableMap): number => {
    const value = trueValue(action.value, "NUMBER", variables);
    switch (action.action) {
      case "SET":
        return value;
      case "ADD":
        return current + value;
      case "SUBTRACT":
        return current - value;
      case "MULTIPLY":
        return current * value;
      case "DIVIDE":
        return current / value;
      case "RANDOM":
        return randomInt(value, trueValue(action.to === undefined ? "" : action.to, "NUMBER", variables));
    }
    return NaN;
  };

  /** `value` within the bounds of `variable` when it's a Number; anything else unchanged. */
  const clamp = (value: any, variable: RuntimeVariable, bounds?: RuntimeBounds): any => {
    if (variable.type !== "NUMBER") return value;
    const bound = bounds ? bounds[variable.id] : undefined;
    if (bound && bound.min !== undefined && value < bound.min) return bound.min;
    if (bound && bound.max !== undefined && value > bound.max) return bound.max;
    return value;
  };

  /** Clamp to bounds; return false without mutation for an incompatible value. */
  const assign = (variable: RuntimeVariable, value: any, bounds?: RuntimeBounds): boolean => {
    if (!isValueOfType(value, variable.type, variable.valueType)) return false;
    if (variable.type !== "MAP" || variable.valueType !== "NUMBER") {
      variable.value = clamp(value, variable, bounds);
      return true;
    }
    let next = {};
    Object.keys(value).forEach((k: string) => {
      next = withEntry(next, k, clamp(value[k], { id: variable.id, type: "NUMBER", value: value[k] }, bounds));
    });
    variable.value = next;
    return true;
  };

  /** Replace, never mutate, the previous value. Return false for incompatible or non-finite results. */
  const apply = (
    variable: RuntimeVariable,
    action: RuntimeAction,
    variables: RuntimeVariableMap,
    bounds?: RuntimeBounds,
  ): boolean => {
    if (action.action === "CALL") {
      if (!action.value) return false;
      const result = callFunction(action.value, [variable.value], variables);
      if (result === FAILED) return false;
      if (assign(variable, result, bounds)) return true;
      report(`${action.value}() must return ${TYPE_NOUN[variable.type]}`);
      return false;
    }
    if (variable.type === "NUMBER") {
      const result = numberResult(variable.value, action, variables);
      if (!isFinite(result)) return false;
      variable.value = clamp(result, variable, bounds);
      return true;
    }
    if (action.action === "SHUFFLE") {
      if (variable.type !== "LIST") return false;
      variable.value = shuffle(variable.value);
      return true;
    }
    if (action.action === "RANDOM") {
      if (variable.type !== "TEXT") return false;
      const items = trueValue(action.value, "LIST", variables).filter((item: string) => item !== "");
      if (!items.length) return false;
      variable.value = items[Math.floor(random() * items.length)];
      return true;
    }
    const value = trueValue(action.value, variable.type, variables);
    switch (variable.type) {
      case "TEXT":
        switch (action.action) {
          case "SET":
            variable.value = value;
            return true;
          case "APPEND":
            variable.value += value;
            return true;
        }
        break;
      case "BOOLEAN":
        switch (action.action) {
          case "SET":
            variable.value = value;
            return true;
          case "NOT":
            variable.value = !value;
            return true;
          case "AND":
            variable.value = variable.value && value;
            return true;
          case "OR":
            variable.value = variable.value || value;
            return true;
        }
        break;
      case "LIST":
        switch (action.action) {
          case "SET":
            variable.value = value;
            return true;
          case "APPEND":
            variable.value = variable.value.concat(value);
            return true;
          case "REMOVE":
            variable.value = variable.value.filter(
              (item: any) => !value.includes(item),
            );
            return true;
        }
        break;
    }
    return false;
  };

  const doAction = (
    action: RuntimeAction,
    variables: RuntimeVariableMap,
    bounds?: RuntimeBounds,
  ): void => {
    const variable = variables[action.variable];
    if (!variable) return;
    if (variable.type !== "MAP") {
      apply(variable, action, variables, bounds);
      return;
    }
    if (action.key === undefined) return;
    const key = getContent(action.key, variables);
    if (action.action === "UNSET") {
      variable.value = withEntry(variable.value, key, undefined);
      return;
    }
    const entry = getEntry(variable, key);
    if (apply(entry, action, variables, bounds)) variable.value = withEntry(variable.value, key, entry.value);
  };

  const executeActionGroup = (
    actionGroup: RuntimeActionGroup,
    variables: RuntimeVariableMap,
    bounds?: RuntimeBounds,
    onSound?: (action: RuntimeAction) => void,
  ): void => {
    if (meets(actionGroup.conditions ?? [], variables)) {
      actionGroup.actions.forEach((a: RuntimeAction) => {
        if (["PLAY_MUSIC", "PLAY_SOUND", "STOP_MUSIC", "SET_MUSIC_VOLUME"].indexOf(a.action) >= 0) {
          if (onSound) onSound(a);
        } else {
          doAction(a, variables, bounds);
        }
      });
    }
  };

  return {
    random,
    getPhrase,
    getPhrases,
    closestPhrase,
    createMeaningTest,
    getContent,
    renderContent,
    formatValue,
    formatVariable: format,
    trueValue,
    evaluateExpression,
    getExpressionError,
    met,
    meets,
    doAction,
    executeActionGroup,
    assign,
    /** Functions every Number expression can call, which script functions never shadow. */
    builtInFunctions: Object.keys(FUNCTIONS),
  };
};

// Factory exports for tests and TypeScript consumers.

const _scope = createRuntimeScope();
export const getContent = _scope.getContent;
export const renderContent = _scope.renderContent;
export const formatValue = _scope.formatValue;
export const formatVariable = _scope.formatVariable;
export const trueValue = _scope.trueValue;
export const evaluateExpression = _scope.evaluateExpression;
export const getExpressionError = _scope.getExpressionError;
export const met = _scope.met;
export const meets = _scope.meets;
export const doAction = _scope.doAction;
export const executeActionGroup = _scope.executeActionGroup;
export const BUILT_IN_FUNCTIONS = _scope.builtInFunctions;
