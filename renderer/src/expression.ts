/**
 * Unified expression engine for templates ({{ }}) and conditions.
 *
 * A recursive descent evaluator supporting arithmetic, comparisons, boolean
 * logic, ternaries, string concatenation, and pipe transforms. CSP-safe:
 * no eval() or new Function().
 *
 * Grammar (lowest to highest precedence):
 *
 *   expr       → pipe
 *   pipe       → ternary ( '|' ( IDENT ( ':' pipeArg )* | literal ) )*
 *   ternary    → or ( '?' expr ':' expr )?
 *   or         → and ( '||' and )*
 *   and        → not ( '&&' not )*
 *   not        → '!' not | comp
 *   comp       → add ( ( '==' | '!=' | '>' | '>=' | '<' | '<=' ) add )?
 *   add        → mul ( ( '+' | '-' ) mul )*
 *   mul        → unary ( ( '*' | '/' | '%' ) unary )*
 *   unary      → ( '-' | '+' ) unary | primary
 *   primary    → '(' expr ')' | NUMBER | STRING | 'true' | 'false' | 'null' | IDENT
 *   IDENT      → name ( '.' name )*
 *
 * Pipe is lowest precedence so `price * quantity | currency` means
 * `(price * quantity) | currency`.
 *
 * A pipe in the true branch of a ternary needs parentheses to take more
 * than one argument, leaving the ternary's colon outside the pipe.
 *
 * A bare literal after `|` is a default value shorthand:
 *   `name | 'Anonymous'` → use 'Anonymous' if name is null/undefined.
 */

import { getCustomPipe } from "./custom-handlers";
import { DEFAULT_LOCALE } from "./locale";
import {
  addDays,
  addMonths,
  formatLocalDay,
  localDate,
  startOfMonth,
} from "./local-date";

// ── Pipe Registry ──────────────────────────────────────────────────────

type PipeFn = (
  value: unknown,
  arg: unknown,
  locale: string,
  ...additionalArgs: unknown[]
) => unknown;

const pipes: Record<string, PipeFn> = {
  percent(value, arg) {
    const num = Number(value);
    if (isNaN(num)) return String(value);
    const decimals = arg != null ? parseInt(String(arg)) : 0;
    return `${(num * 100).toFixed(decimals)}%`;
  },

  number(value, arg, locale) {
    const num = Number(value);
    if (isNaN(num)) return String(value);
    const decimals = arg != null ? parseInt(String(arg)) : undefined;
    return num.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  },

  compact(value, arg, locale) {
    const num = Number(value);
    if (isNaN(num)) return String(value);
    const decimals = arg != null ? parseInt(String(arg)) : undefined;
    return num.toLocaleString(locale, {
      notation: "compact",
      maximumFractionDigits: decimals,
    });
  },

  currency(value, arg, locale) {
    const num = Number(value);
    if (isNaN(num)) return String(value);
    const currency = String(arg ?? "USD");
    return num.toLocaleString(locale, { style: "currency", currency });
  },

  localDate,
  addDays,
  addMonths,
  startOfMonth,

  date(value, arg, locale) {
    const text = String(value);
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) return text;
    const options: Intl.DateTimeFormatOptions = /^\d{4}-\d{2}-\d{2}$/.test(text)
      ? { timeZone: "UTC" }
      : {};
    if (arg === "short") return date.toLocaleDateString(locale, options);
    return date.toLocaleDateString(locale, {
      ...options,
      year: "numeric",
      month: arg === "long" ? "long" : "short",
      day: "numeric",
    });
  },

  time(value, _arg, locale) {
    const d = new Date(String(value));
    if (isNaN(d.getTime())) {
      const t = new Date(`1970-01-01T${value}`);
      if (!isNaN(t.getTime()))
        return t.toLocaleTimeString(locale, {
          hour: "numeric",
          minute: "2-digit",
        });
      return String(value);
    }
    return d.toLocaleTimeString(locale, {
      hour: "numeric",
      minute: "2-digit",
    });
  },

  datetime(value, _arg, locale) {
    const d = new Date(String(value));
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  },

  upper(value) {
    return String(value).toUpperCase();
  },

  lower(value) {
    return String(value).toLowerCase();
  },

  length(value) {
    if (Array.isArray(value)) return value.length;
    if (typeof value === "string") return value.length;
    return 0;
  },

  join(value, arg) {
    if (Array.isArray(value)) return value.join(String(arg ?? ", "));
    return String(value);
  },

  truncate(value, arg) {
    const s = String(value);
    const n = arg != null ? parseInt(String(arg)) : 0;
    if (n > 0 && s.length > n) return s.slice(0, n) + "...";
    return s;
  },

  default(value, arg) {
    if (value == null) return arg === undefined ? "" : arg;
    return value;
  },

  first(value) {
    if (Array.isArray(value)) return value[0];
    return value;
  },

  last(value) {
    if (Array.isArray(value)) return value[value.length - 1];
    return value;
  },

  abs(value) {
    const num = Number(value);
    if (isNaN(num)) return value;
    return Math.abs(num);
  },

  round(value, arg) {
    const num = Number(value);
    if (isNaN(num)) return value;
    const decimals = arg != null ? parseInt(String(arg)) : 0;
    const factor = Math.pow(10, decimals);
    return Math.round(num * factor) / factor;
  },

  selectattr(value, arg) {
    if (!Array.isArray(value) || !arg) return value;
    const key = String(arg);
    return value.filter(
      (item) =>
        item != null &&
        typeof item === "object" &&
        !!(item as Record<string, unknown>)[key],
    );
  },

  rejectattr(value, arg) {
    if (!Array.isArray(value) || !arg) return value;
    const key = String(arg);
    return value.filter(
      (item) =>
        item != null &&
        typeof item === "object" &&
        !(item as Record<string, unknown>)[key],
    );
  },

  pluralize(value, arg, _locale, plural) {
    const count = Number(value);
    const singular = String(arg ?? "item");
    return count === 1 ? singular : String(plural ?? singular + "s");
  },
};

// ── Tokenizer ──────────────────────────────────────────────────────────

type TokenType =
  | "string"
  | "number"
  | "ident"
  | "bool"
  | "null"
  | "op"
  | "paren"
  | "not"
  | "pipe"
  | "question"
  | "colon"
  | "end";

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    // Skip whitespace
    if (/\s/.test(input[i])) {
      i++;
      continue;
    }

    // Two-char operators (must check before single-char)
    const two = input.slice(i, i + 2);
    if (["==", "!=", ">=", "<=", "||", "&&"].includes(two)) {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }

    const ch = input[i];

    // Comparison operators
    if (ch === ">" || ch === "<") {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    // Arithmetic operators
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "%") {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    // Not
    if (ch === "!") {
      tokens.push({ type: "not", value: "!" });
      i++;
      continue;
    }

    // Parens
    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i++;
      continue;
    }

    // Pipe
    if (ch === "|") {
      tokens.push({ type: "pipe", value: "|" });
      i++;
      continue;
    }

    // Ternary
    if (ch === "?") {
      tokens.push({ type: "question", value: "?" });
      i++;
      continue;
    }

    if (ch === ":") {
      tokens.push({ type: "colon", value: ":" });
      i++;
      continue;
    }

    // Single-quoted string
    if (ch === "'") {
      let str = "";
      i++; // skip opening quote
      while (i < input.length && input[i] !== "'") {
        str += input[i];
        i++;
      }
      i++; // skip closing quote
      tokens.push({ type: "string", value: str });
      continue;
    }

    // Double-quoted strings use JSON quoting, including escaped quotes.
    if (ch === '"') {
      const start = i++;
      while (i < input.length && input[i] !== '"') {
        i += input[i] === "\\" ? 2 : 1;
      }
      if (i >= input.length) throw new Error("Unterminated string");
      tokens.push({
        type: "string",
        value: JSON.parse(input.slice(start, ++i)),
      });
      continue;
    }

    // Number
    if (
      /\d/.test(ch) ||
      (ch === "." && i + 1 < input.length && /\d/.test(input[i + 1]))
    ) {
      const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(
        input.slice(i),
      )![0];
      tokens.push({ type: "number", value: number });
      i += number.length;
      continue;
    }

    // Identifier or keyword
    if (/[a-zA-Z_$]/.test(ch)) {
      let ident = "";
      while (i < input.length && /[a-zA-Z0-9_.$]/.test(input[i])) {
        ident += input[i];
        i++;
      }
      if (ident === "true" || ident === "false") {
        tokens.push({ type: "bool", value: ident });
      } else if (ident === "null") {
        tokens.push({ type: "null", value: ident });
      } else if (ident === "not") {
        tokens.push({ type: "not", value: "!" });
      } else if (ident === "and") {
        tokens.push({ type: "op", value: "&&" });
      } else if (ident === "or") {
        tokens.push({ type: "op", value: "||" });
      } else {
        tokens.push({ type: "ident", value: ident });
      }
      continue;
    }

    throw new Error(`Unexpected character: ${ch}`);
  }

  tokens.push({ type: "end", value: "" });
  return tokens;
}

function literalValue(token: Token): unknown {
  if (token.type === "bool") return token.value === "true";
  if (token.type === "number") return parseFloat(token.value);
  if (token.type === "null") return null;
  return token.value;
}

// ── Parser ─────────────────────────────────────────────────────────────

class Parser {
  private tokens: Token[];
  private pos = 0;
  private ctx: Record<string, unknown>;
  private locale: string;
  private clock?: Date;

  constructor(tokens: Token[], ctx: Record<string, unknown>, locale: string) {
    this.tokens = tokens;
    this.ctx = ctx;
    this.locale = locale;
  }

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private advance(): Token {
    return this.tokens[this.pos++];
  }

  private expect(type: TokenType, value?: string): Token {
    const tok = this.advance();
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      throw new Error(
        `Expected ${type}${value ? ` '${value}'` : ""}, got ${tok.type} '${
          tok.value
        }'`,
      );
    }
    return tok;
  }

  expectEnd(): void {
    if (this.peek().type !== "end") {
      throw new Error(`Unexpected token: ${this.peek().value}`);
    }
  }

  // expr → pipe
  parseExpr(limitPipeArgs = false): unknown {
    return this.parsePipe(limitPipeArgs);
  }

  // pipe → ternary ( '|' ( IDENT ( ':' pipeArg )* | literal ) )*
  private parsePipe(limitPipeArgs: boolean): unknown {
    let value = this.parseTernary(limitPipeArgs);

    while (this.peek().type === "pipe") {
      this.advance(); // consume '|'
      const next = this.peek();

      if (next.type === "ident") {
        const name = this.advance().value;
        const args: unknown[] = [];
        while (
          this.peek().type === "colon" &&
          (!limitPipeArgs || !args.length)
        ) {
          this.advance();
          args.push(this.parsePipeArg());
        }
        const [arg, ...additionalArgs] = args;
        const builtin = pipes[name];
        if (builtin) {
          value = builtin(value, arg, this.locale, ...additionalArgs);
        } else {
          const custom = getCustomPipe(name);
          if (custom) value = custom(value, arg, ...additionalArgs);
        }
        // Unknown pipe: pass through unchanged
      } else if (
        next.type === "string" ||
        next.type === "number" ||
        next.type === "bool" ||
        next.type === "null"
      ) {
        // Default value shorthand: value | 'fallback'
        const tok = this.advance();
        if (value == null) value = literalValue(tok);
      } else {
        throw new Error(
          `Expected pipe name or default value, got ${next.type}`,
        );
      }
    }

    return value;
  }

  private parsePipeArg(): unknown {
    const token = this.advance();
    if (token.type === "end" || token.type === "colon") {
      throw new Error("Expected a pipe argument");
    }
    if (
      token.type === "op" &&
      (token.value === "-" || token.value === "+") &&
      this.peek().type === "number"
    ) {
      return Number(token.value + this.advance().value);
    }
    return literalValue(token);
  }

  // ternary → or ( '?' expr ':' expr )?
  private parseTernary(limitPipeArgs: boolean): unknown {
    const condition = this.parseOr();

    if (this.peek().type === "question") {
      this.advance(); // consume '?'
      // Preserve one-argument pipes here, where the next colon may be
      // the ternary separator. Parenthesized expressions clear this limit.
      const consequent = this.parseExpr(true);
      this.expect("colon");
      const alternate = this.parseExpr(limitPipeArgs);
      return condition ? consequent : alternate;
    }

    return condition;
  }

  // or → and ( '||' and )*
  private parseOr(): unknown {
    let left = this.parseAnd();
    while (this.peek().type === "op" && this.peek().value === "||") {
      this.advance();
      const right = this.parseAnd();
      left = left || right;
    }
    return left;
  }

  // and → not ( '&&' not )*
  private parseAnd(): unknown {
    let left = this.parseNot();
    while (this.peek().type === "op" && this.peek().value === "&&") {
      this.advance();
      const right = this.parseNot();
      left = left && right;
    }
    return left;
  }

  // not → '!' not | comp
  private parseNot(): unknown {
    if (this.peek().type === "not") {
      this.advance();
      return !this.parseNot();
    }
    return this.parseComp();
  }

  // comp → add ( compOp add )?
  private parseComp(): unknown {
    const left = this.parseAdd();

    const tok = this.peek();
    if (
      tok.type === "op" &&
      ["==", "!=", ">", ">=", "<", "<="].includes(tok.value)
    ) {
      this.advance();
      const right = this.parseAdd();
      switch (tok.value) {
        case "==":
          return left == right;
        case "!=":
          return left != right;
        case ">":
          return (left as number) > (right as number);
        case ">=":
          return (left as number) >= (right as number);
        case "<":
          return (left as number) < (right as number);
        case "<=":
          return (left as number) <= (right as number);
      }
    }

    return left;
  }

  // add → mul ( ( '+' | '-' ) mul )*
  private parseAdd(): unknown {
    let left = this.parseMul();

    while (
      this.peek().type === "op" &&
      (this.peek().value === "+" || this.peek().value === "-")
    ) {
      const op = this.advance().value;
      const right = this.parseMul();
      if (op === "+") {
        // String concatenation if either side is a string
        if (typeof left === "string" || typeof right === "string") {
          left = String(left) + String(right);
        } else {
          left = Number(left) + Number(right);
        }
      } else {
        left = Number(left) - Number(right);
      }
    }

    return left;
  }

  // mul → unary ( ( '*' | '/' ) unary )*
  private parseMul(): unknown {
    let left = this.parseUnary();

    while (
      this.peek().type === "op" &&
      (this.peek().value === "*" ||
        this.peek().value === "/" ||
        this.peek().value === "%")
    ) {
      const op = this.advance().value;
      const right = this.parseUnary();
      if (op === "*") {
        left = Number(left) * Number(right);
      } else if (op === "/") {
        left = Number(left) / Number(right);
      } else {
        left = Number(left) % Number(right);
      }
    }

    return left;
  }

  // unary → ( '-' | '+' ) unary | primary
  private parseUnary(): unknown {
    const tok = this.peek();
    if (tok.type === "op" && (tok.value === "-" || tok.value === "+")) {
      this.advance();
      const val = this.parseUnary();
      return tok.value === "-" ? -Number(val) : +Number(val);
    }
    return this.parsePrimary();
  }

  // primary → '(' expr ')' | NUMBER | STRING | 'true' | 'false' | 'null' | IDENT
  private parsePrimary(): unknown {
    const tok = this.peek();

    if (tok.type === "paren" && tok.value === "(") {
      this.advance();
      const val = this.parseExpr();
      this.expect("paren", ")");
      return val;
    }

    if (tok.type === "number") {
      this.advance();
      return parseFloat(tok.value);
    }

    if (tok.type === "string") {
      this.advance();
      return tok.value;
    }

    if (tok.type === "bool") {
      this.advance();
      return tok.value === "true";
    }

    if (tok.type === "null") {
      this.advance();
      return null;
    }

    if (tok.type === "ident") {
      this.advance();
      return this.resolve(tok.value);
    }

    throw new Error(`Unexpected token: ${tok.type} '${tok.value}'`);
  }

  /** Resolve a dot-path identifier from context. */
  private resolve(path: string): unknown {
    const [key, ...parts] = path.split(".");
    let current = this.ctx[key];
    if (key === "$today" || key === "$now") {
      const clock = (this.clock ??= new Date());
      current = key === "$today" ? formatLocalDay(clock) : clock.toISOString();
    }
    for (const part of parts) {
      if (current == null) return undefined;
      if (
        part === "length" &&
        (Array.isArray(current) || typeof current === "string")
      ) {
        return (current as string | unknown[]).length;
      }
      if (typeof current !== "object") return undefined;
      current = (current as Record<string, unknown>)[part];
    }
    return current;
  }
}

// ── Public API ─────────────────────────────────────────────────────────

/**
 * Evaluate an expression string against a context object.
 * Returns the evaluated value (preserves types).
 * Throws on parse/evaluation errors.
 */
export function evaluate(
  expr: string,
  ctx: Record<string, unknown>,
  locale = DEFAULT_LOCALE,
): unknown {
  const tokens = tokenize(expr);
  const parser = new Parser(tokens, ctx, locale);
  const result = parser.parseExpr();
  parser.expectEnd();
  return result;
}
