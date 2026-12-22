import "mocha";
import { tokenizer, Token } from "../src/parser";
import { EOT } from "./test_util";
import chai = require("chai");
const assert = chai.assert;

describe("tokenizer", () => {
  const tok = (literal: string, type: string) => ({ literal, type }) as Token;

  it("eot", () => {
    assert.deepEqual(tokenizer(""), [EOT]);
  });

  it("false", () => {
    assert.deepEqual(tokenizer("false"), [
      { literal: "false", type: "Word" },
      EOT,
    ]);
  });

  it("userName is AttrPath", () => {
    assert.deepEqual(tokenizer("userName"), [
      { literal: "userName", type: "Word" },
      EOT,
    ]);
  });

  it("userName eq -12", () => {
    assert.deepEqual(
      [tok("userName", "Word"), tok("eq", "Word"), tok("-12", "Number"), EOT],
      tokenizer("userName eq -12"),
    );
  });

  it("0Field1 eq -12", () => {
    assert.deepEqual(
      [tok("0Field1", "Word"), tok("eq", "Word"), tok("-12", "Number"), EOT],
      tokenizer("0Field1 eq -12"),
    );
  });

  it("(123 eq -12) and title pr", () => {
    assert.deepEqual(
      [
        tok("(", "Bracket"),
        tok("123", "Word"),
        tok("eq", "Word"),
        tok("-12", "Number"),
        tok(")", "Bracket"),
        tok("and", "Word"),
        tok("title", "Word"),
        tok("pr", "Word"),
        EOT,
      ],
      tokenizer("(123 eq -12) and title pr"),
    );
  });

  it("sub-attribute after ValPath", () => {
    assert.deepEqual(
      tokenizer('emails[type eq "work"].value eq "user@example.com"'),
      [
        tok("emails", "Word"),
        tok("[", "Bracket"),
        tok("type", "Word"),
        tok("eq", "Word"),
        tok('"work"', "Quoted"),
        tok("].", "Bracket"),
        tok("value", "Word"),
        tok("eq", "Word"),
        tok('"user@example.com"', "Quoted"),
        EOT,
      ],
    );
  });

  it("support of quoted values", () => {
    assert.deepEqual(tokenizer('displayName eq "Alice \\"and\\" Bob"'), [
      tok("displayName", "Word"),
      tok("eq", "Word"),
      tok('"Alice \\"and\\" Bob"', "Quoted"),
      EOT,
    ]);
  });

  it("line breaks in quoted values", () => {
    assert.deepEqual(tokenizer('userName eq "a\n\nb"'), [
      tok("userName", "Word"),
      tok("eq", "Word"),
      tok('"a\n\nb"', "Quoted"),
      EOT,
    ]);
  });

  // ReDoS regression: fails on mocha's default 2s timeout if backtracking is
  // exponential. Keep it at 30 line breaks, more would hang instead of failing.
  it("unterminated quoted value with many line breaks", () => {
    assert.throws(
      () => tokenizer('userName eq "' + "\n".repeat(30) + "x"),
      /unexpected token/,
    );
  });
});
