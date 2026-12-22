/// <reference types="node" />
import { assert } from "chai";
import { filter, parse, FilterOptions } from "../src";

describe("filter", () => {
    it("end to end or condition", () => {
        const f = filter(parse(`userName eq "test1@example.com" or userName eq "test2@example.com"`));
        const users = [
            { userName: "test1@example.com" },
            { userName: "test2@example.com" }
        ];
        const ret = users.filter(f);
        assert.deepEqual(ret, users);
    });
    it("end to end and condition", () => {
        const f = filter(parse(`userName eq "test1@example.com" and id eq "id_1"`));
        const users = [
            { userName: "test1@example.com", id: "id_1" },
            { userName: "test2@example.com", id: "id_2" }
        ];
        const ret = users.filter(f);
        assert.deepEqual(ret, [users[0]]);
    });
    it("end to end shielding backslash in quotes", () => {
        const f = filter(parse(`userName eq "domain\\user.name"`));
        const users = [
            { userName: "domain\\user.name" }
        ];
        const ret = users.filter(f);
        assert.deepEqual(ret, users);
    });
});

describe("filter — case-insensitive comparisons (RFC 7643 §2.7)", () => {
    it("eq matches regardless of case by default", () => {
        const f = filter(parse(`userName eq "JohnDoe"`));
        assert.isTrue(f({ userName: "johndoe" }));
        assert.isTrue(f({ userName: "JOHNDOE" }));
        assert.isTrue(f({ userName: "JohnDoe" }));
    });

    it("ne is case-insensitive by default", () => {
        const f = filter(parse(`userName ne "JohnDoe"`));
        assert.isFalse(f({ userName: "johndoe" }));
        assert.isFalse(f({ userName: "JOHNDOE" }));
        assert.isTrue(f({ userName: "JaneDoe" }));
    });

    it("co is case-insensitive by default", () => {
        const f = filter(parse(`userName co "JOHN"`));
        assert.isTrue(f({ userName: "john.doe" }));
        assert.isTrue(f({ userName: "John.Doe" }));
        assert.isFalse(f({ userName: "jane.doe" }));
    });

    it("sw is case-insensitive by default", () => {
        const f = filter(parse(`userName sw "JOHN"`));
        assert.isTrue(f({ userName: "john.doe" }));
        assert.isTrue(f({ userName: "John.Doe" }));
        assert.isFalse(f({ userName: "doe.john" }));
    });

    it("ew is case-insensitive by default", () => {
        const f = filter(parse(`userName ew "DOE"`));
        assert.isTrue(f({ userName: "john.doe" }));
        assert.isTrue(f({ userName: "John.Doe" }));
        assert.isFalse(f({ userName: "doe.john" }));
    });

    it("non-string values are unaffected by case normalization", () => {
        const fEq = filter(parse(`score eq 42`));
        assert.isTrue(fEq({ score: 42 }));
        assert.isFalse(fEq({ score: 43 }));

        const fBool = filter(parse(`active eq true`));
        assert.isTrue(fBool({ active: true }));
        assert.isFalse(fBool({ active: false }));
    });

    it("caseExact: true restores case-sensitive behavior globally", () => {
        const opts: FilterOptions = { caseExact: true };
        const f = filter(parse(`userName eq "JohnDoe"`), opts);
        assert.isTrue(f({ userName: "JohnDoe" }));
        assert.isFalse(f({ userName: "johndoe" }));
        assert.isFalse(f({ userName: "JOHNDOE" }));
    });

    it("CaseExactResolver provides per-attribute control", () => {
        const opts: FilterOptions = {
            caseExact: (attr: string) => attr === "externalId"
        };
        const fUser = filter(parse(`userName eq "JohnDoe"`), opts);
        assert.isTrue(fUser({ userName: "johndoe" }));   // case-insensitive

        const fExt = filter(parse(`externalId eq "ABC123"`), opts);
        assert.isTrue(fExt({ externalId: "ABC123" }));   // case-sensitive: exact match
        assert.isFalse(fExt({ externalId: "abc123" }));  // case-sensitive: no match
    });

    it("Microsoft Entra ID use case — username differs only in case", () => {
        const f = filter(parse(`userName eq "user@contoso.com"`));
        const users = [
            { userName: "User@Contoso.COM" },
            { userName: "user@contoso.com" },
            { userName: "other@contoso.com" },
        ];
        const ret = users.filter(f);
        assert.deepEqual(ret, [users[0], users[1]]);
    });
});

describe("filter — Date values (RFC 7644 §3.4.2.2)", () => {
    const match = (exp: string, created: any = new Date("2024-01-01T00:00:00Z")) =>
        filter(parse(`meta.created ${exp}`))({ meta: { created } });

    it("Microsoft Entra ID use case — meta.Created gt a dateTime with an offset", () => {
        const f = filter(parse(`meta.Created gt "2015-10-10T14:38:21.8617979-07:00"`));
        assert.isTrue(f({ meta: { created: new Date("2015-10-10T21:38:22Z") } }));
        assert.isFalse(f({ meta: { created: new Date("2015-10-10T21:38:21Z") } }));
    });

    it("compares chronologically", () => {
        const before = `"2015-10-10T00:00:00Z"`;
        const after = `"2030-10-10T00:00:00Z"`;
        for (const op of ["gt", "ge", "ne"]) assert.isTrue(match(`${op} ${before}`), op);
        for (const op of ["lt", "le", "eq"]) assert.isFalse(match(`${op} ${before}`), op);
        for (const op of ["lt", "le", "ne"]) assert.isTrue(match(`${op} ${after}`), op);
        for (const op of ["gt", "ge", "eq"]) assert.isFalse(match(`${op} ${after}`), op);
    });

    it("treats the same instant as equal whatever its offset", () => {
        for (const same of [`"2024-01-01T00:00:00Z"`, `"2024-01-01T01:00:00+01:00"`, `"2023-12-31t16:00:00.000-08:00"`]) {
            for (const op of ["eq", "ge", "le"]) assert.isTrue(match(`${op} ${same}`), `${op} ${same}`);
            for (const op of ["ne", "gt", "lt"]) assert.isFalse(match(`${op} ${same}`), `${op} ${same}`);
        }
    });

    it("reads a dateTime without offset as UTC, whatever the server time zone", () => {
        const tz = process.env.TZ;
        try {
            for (const zone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
                process.env.TZ = zone;
                assert.isTrue(match(`eq "2024-01-01T00:00:00"`), zone);
                assert.isTrue(match(`gt "2023-12-31T23:59:59.999"`), zone);
                assert.isTrue(match(`lt "2024-01-01T00:00:01"`), zone);
            }
        } finally {
            if (tz === undefined) delete process.env.TZ;
            else process.env.TZ = tz;
        }
    });

    it("only matches ne when either side is not a valid dateTime", () => {
        // Date.parse accepts "room 5" (May 2001), which is not a dateTime.
        for (const invalid of [`"nope"`, `""`, `"room 5"`, `"2015-10-10"`, `"2015-13-45T00:00:00Z"`, `null`]) {
            for (const op of ["eq", "gt", "lt", "ge", "le"]) assert.isFalse(match(`${op} ${invalid}`), `${op} ${invalid}`);
            assert.isTrue(match(`ne ${invalid}`), `ne ${invalid}`);
        }
        const invalidDate = new Date(NaN);
        for (const op of ["eq", "gt", "lt", "ge", "le"]) assert.isFalse(match(`${op} "2024-01-01T00:00:00Z"`, invalidDate), op);
        assert.isTrue(match(`ne "2024-01-01T00:00:00Z"`, invalidDate));
    });

    it("still compares string values as strings", () => {
        assert.isTrue(match(`gt "2015-10-10"`, "2024-01-01T00:00:00Z"));
        assert.isFalse(match(`eq "2024-01-01T01:00:00+01:00"`, "2024-01-01T00:00:00Z"));
    });
});
