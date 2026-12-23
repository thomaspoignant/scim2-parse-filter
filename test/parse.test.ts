import { eq, op, pr, and, or, v } from "./test_util";
import { Filter, parse, stringify } from "../src";
import { assert } from "chai";

// When modifying or adding to these tests,
// please make sure to do the inverse test in stringify!

const test = (text: string, e: Filter) => {
  it(text, () => {
    assert.deepEqual(parse(text), e);
  });
};
describe('parse', () => {
  describe("logic", () => {
    function to_s(f: Filter): any {
      switch (f.op) {
        case "eq":
          return `${f.attrPath}-${f.op}-${f.compValue}`;
        case "or":
        case "and":
          return `${f.op}(${f.filters.map(to_s).join(" ")})`;
        default:
          return f;
      }
    }
    function teq(e: string, a: Filter) {
      assert.deepEqual(to_s(a), to_s(parse(e)), e);
    }
    const [a1, e1]: [Filter, string] = [eq("n1", 1), "n1 eq 1"];
    const [a2, e2]: [Filter, string] = [eq("n2", 2), "n2 eq 2"];
    const [a3, e3]: [Filter, string] = [eq("n3", 3), "n3 eq 3"];
    const [a4, e4]: [Filter, string] = [eq("n4", 4), "n4 eq 4"];
    it("symple", () => {
      teq(`${e1}`, a1);
    });
    it("and", () => {
      teq(`${e1} and ${e2}`, and(a1, a2));
    });

    it("and and", () => {
      teq(`${e1} and ${e2} and ${e3}`, and(a1, a2, a3));
    });
    it("and or", () => {
      teq(`${e1} and ${e2} or ${e3}`, or(and(a1, a2), a3));
    });
    it("or and", () => {
      teq(`${e1} or ${e2} and ${e3}`, or(a1, and(a2, a3)));
    });
    it("or or", () => {
      teq(`${e1} or ${e2} or ${e3}`, or(a1, a2, a3));
    });

    it("and and and", () => {
      teq(`${e1} and ${e2} and ${e3} and ${e4}`, and(a1, a2, a3, a4));
    });
    it("and and or", () => {
      teq(`${e1} and ${e2} and ${e3} or ${e4}`, or(and(a1, a2, a3), a4));
    });
    it("and or and", () => {
      teq(`${e1} and ${e2} or ${e3} and ${e4}`, or(and(a1, a2), and(a3, a4)));
    });
    it("and or or", () => {
      teq(`${e1} and ${e2} or ${e3} or ${e4}`, or(and(a1, a2), a3, a4));
    });
    it("or and and", () => {
      teq(`${e1} or ${e2} and ${e3} and ${e4}`, or(a1, and(a2, a3, a4)));
    });
    it("or and or", () => {
      teq(`${e1} or ${e2} and ${e3} or ${e4}`, or(a1, and(a2, a3), a4));
    });
    it("or and or and or and or", () => {
      teq(
        `${e1} or ${e2} and ${e3} or ${e4} and ${e1} or ${e2} and ${e3} or ${e4}`,
        or(a1, and(a2, a3), and(a4, a1), and(a2, a3), a4)
      );
    });
    it("and or and or and or and", () => {
      teq(
        `${e2} and ${e3} or ${e4} and ${e1} or ${e2} and ${e3} or ${e4} and ${e1}`,
        or(and(a2, a3), and(a4, a1), and(a2, a3), and(a4, a1))
      );
    });
  });
  describe('operator ignore case', () => {
    test(`hoge Eq "hoge"`, eq("hoge", "hoge"));
  });

  describe("samples", () => {
    test('userName eq "bjensen"', eq("userName", "bjensen"));
    test(
      `name.familyName co "O'Malley"`,
      op("co", "name.familyName", "O'Malley")
    );
    test(`userName sw "J"`, op("sw", "userName", "J"));
    test(
      `urn:ietf:params:scim:schemas:core:2.0:User:userName sw "J"`,
      op("sw", "urn:ietf:params:scim:schemas:core:2.0:User:userName", "J")
    );
    test(`title pr`, pr("title"));
    test(
      `meta.lastModified gt "2011-05-13T04:42:34Z"`,
      op("gt", "meta.lastModified", "2011-05-13T04:42:34Z")
    );
    test(
      `meta.lastModified ge "2011-05-13T04:42:34Z"`,
      op("ge", "meta.lastModified", "2011-05-13T04:42:34Z")
    );
    test(
      `meta.lastModified lt "2011-05-13T04:42:34Z"`,
      op("lt", "meta.lastModified", "2011-05-13T04:42:34Z")
    );
    test(
      `meta.lastModified le "2011-05-13T04:42:34Z"`,
      op("le", "meta.lastModified", "2011-05-13T04:42:34Z")
    );
    test(
      `title pr and userType eq "Employee"`,
      and(pr("title"), eq("userType", "Employee"))
    );
    test(
      `title pr or userType eq "Intern"`,
      or(pr("title"), eq("userType", "Intern"))
    );
    test('balance lt 10 and title pr', and(op("lt", "balance", 10), pr("title")));
    test('balance lt -10 and title pr', and(op("lt", "balance", -10), pr("title")));
    test('balance lt -10 and balance gt -100', and(op("lt", "balance", -10), op("gt", "balance", -100)));
    test('title pr and (balance gt 10 or balance lt -10)', and(pr("title"), or(op("gt", "balance", 10), op("lt", "balance", -10))));
    test('balance lt 1e+21 and title pr', and(op("lt", "balance", 1e21), pr("title")));
    test(
      `schemas eq "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User"`,
      eq(
        "schemas",
        "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User"
      )
    );
    test(
      `userType eq "Employee" and (emails co "example.com" or emails co "example.org")`,
      and(
        eq("userType", "Employee"),
        or(op("co", "emails", "example.com"), op("co", "emails", "example.org"))
      )
    );
    test(
      `userType ne "Employee" and not (emails co "example.com" or emails co "example.org")`,
      and(op("ne", "userType", "Employee"), {
        op: "not",
        filter: or(
          op("co", "emails", "example.com"),
          op("co", "emails", "example.org")
        )
      })
    );
    test(
      `not (emails co "example.com" or emails co "example.org") and userType ne "Employee"`,
      and(
        {
          op: "not",
          filter: or(
            op("co", "emails", "example.com"),
            op("co", "emails", "example.org")
          )
        },
        op("ne", "userType", "Employee")
      )
    );
    test(
      `userType eq "Employee" and not (emails co "example.com" or emails co "example.org") and userType ne "Employee"`,
      and(
        op("eq", "userType", "Employee"),
        {
          op: "not",
          filter: or(
            op("co", "emails", "example.com"),
            op("co", "emails", "example.org")
          )
        },
        op("ne", "userType", "Employee")
      )
    );
    test(
      `userType eq "Employee" or not (emails co "example.com" or emails co "example.org") and userType ne "Employee"`,
      or(
        op("eq", "userType", "Employee"),
        and(
          {
            op: "not",
            filter: or(
              op("co", "emails", "example.com"),
              op("co", "emails", "example.org")
            )
          },
          op("ne", "userType", "Employee")
        )
      )
    );
    test(
      `(userType eq "Employee" or userType eq "Employer") and emails sw "foo" and not (emails co "example.com" or emails co "example.org")`,
      and(
        or(
          op("eq", "userType", "Employee"),
          op("eq", "userType", "Employer"),
        ),
        op("sw", "emails", "foo"),
        {
          op: "not",
          filter: or(
            op("co", "emails", "example.com"),
            op("co", "emails", "example.org")
          )
        },
      )
    );
    test(
      `userType eq "Employee" and (emails sw "foo" or not (emails co "example.com" or emails co "example.org"))`,
      and(
        op("eq", "userType", "Employee"),
        or(
          op("sw", "emails", "foo"),
          {
            op: "not",
            filter: or(
              op("co", "emails", "example.com"),
              op("co", "emails", "example.org")
            )
          },
        ),
      )
    );
    test(
      `userType eq "Employee" and (emails.type eq "work")`,
      and(eq("userType", "Employee"), eq("emails.type", "work"))
    );
    test(
      `userType eq "Employee" and emails[type eq "work" and value co "@example.com"]`,
      and(eq("userType", "Employee"), v("emails", and(eq("type", "work"), op("co", "value", "@example.com"))))
    );
    test(
        `emails[type eq "work"] and emails.value eq "user@example.com"`,
      and(
        v("emails", eq("type", "work")),
        eq("emails.value", "user@example.com"),
      )
    );
    test(
      `emails[type eq "work"].value eq "user@example.com"`,
      and(
        v("emails", eq("type", "work")),
        eq("emails.value", "user@example.com"),
      )
    );
    test(
      `emails[type eq "work"].value eq "user@example.com" and name eq "foo"`,
      and(
        and(
          v("emails", eq("type", "work")),
          eq("emails.value", "user@example.com"),
        ),
        eq("name", "foo"),
      )
    );
    test(`members[$ref eq "foo"]`, v("members", eq("$ref", "foo")));
    test(`members.$ref eq "foo"`, eq("members.$ref", "foo"));
    test(
      `members[type eq "User"].$ref eq "foo"`,
      and(v("members", eq("type", "User")), eq("members.$ref", "foo"))
    );
    test(
      `emails[type eq "work" and value co "@example.com"] or ims[type eq "xmpp" and value co "@foo.com"]`,
      or(
        v("emails", and(eq("type", "work"), op("co", "value", "@example.com"))),
        v("ims", and(eq("type", "xmpp"), op("co", "value", "@foo.com")))
      )
    );
    test(
      `emails[value[hoge eq "@example.com"] and value[hoge eq "@example.com"]] or name eq "xxx"`,
      or(
        v("emails", and(v("value", eq("hoge", "@example.com")), v("value", eq("hoge", "@example.com")))),
        eq("name", "xxx"))
    );
  });

  describe('backslash in value', () => {
    test('userName eq "domain\\\\user"', eq("userName", "domain\\user"));
    test('path eq "C:\\\\"', eq("path", "C:\\"));
    test('path eq "a\\\\\\"b"', eq("path", 'a\\"b'));
    test('path eq "\\\\" and x pr', and(eq("path", "\\"), pr("x")));

    it('consistent parse and stringify of backslashes', () => {
      for (const value of ['domain\\user', 'C:\\', '\\\\server\\share', '\\"', '"\\', '\\\\']) {
        const f : Filter = { op: 'eq', attrPath: 'a', compValue: value }

        assert.deepEqual(parse(stringify(f)), f)
      }
    })
  })

  describe("$ref is only a whole name or the last sub-attribute", () => {
    const urn = "urn:ietf:params:scim:schemas:core:2.0:Group:members.$ref";
    test(`${urn} eq "foo"`, eq(urn, "foo"));
    ["a$ref", "$ref$ref", "$ref-x", "$ref%24where", "$ref.x"].forEach((name) => {
      it(`${name} is rejected`, () => {
        assert.throws(() => parse(`${name} eq "foo"`), /unexpected token/i);
      });
    });
  });

  describe('attrPath start with number', () => {
    test('064869bf-be25-466f-803d-004a0540574b eq "bjensen"', eq("064869bf-be25-466f-803d-004a0540574b", "bjensen"));
    test('123 eq "bjensen"', eq("123", "bjensen"));

    it('consistent parse and stringify', () => {
      const f : Filter = {
        op: 'eq',
        attrPath: '064869bf-be25-466f-803d-004a0540574b',
        compValue: 'bjensen'
      }
      const string = stringify(f)
      const ff = parse(string)

      assert.deepEqual(f, ff)
    })
  })
});
