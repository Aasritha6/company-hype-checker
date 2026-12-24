import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET } from "../app/api/axiom/stream/route";

// No network: every source fails straight away, which is enough to see who gets in.
globalThis.fetch = async () => {
  throw new Error("offline");
};
delete process.env.ANAKIN_API_KEY;
delete process.env.GEMINI_API_KEY;

async function scan(ip, params) {
  const url = `http://localhost/api/axiom/stream?${params}`;
  const response = await GET(new NextRequest(url, { headers: { "x-forwarded-for": ip } }));
  return response.text();
}

test("the sixth live scan in a minute is refused, per visitor", async () => {
  for (let i = 0; i < 5; i++) {
    assert.match(await scan("1.1.1.1", "query=Tesla&live=1"), /final_verdict/);
  }
  const refused = await scan("1.1.1.1", "query=Tesla&live=1");
  assert.match(refused, /Too many live scans/);
  assert.doesNotMatch(refused, /final_verdict/);
  assert.match(await scan("2.2.2.2", "query=Tesla&live=1"), /final_verdict/);
});

test("a made-up demo name does not skip the limit", async () => {
  for (let i = 0; i < 5; i++) await scan("3.3.3.3", "query=Tesla&demo=nope");
  assert.match(await scan("3.3.3.3", "query=Tesla&demo=nope"), /Too many live scans/);
});

test("demos are not limited, because they cost nothing", async () => {
  const runs = await Promise.all(
    Array.from({ length: 7 }, () => scan("4.4.4.4", "query=Cursor&demo=cursor"))
  );
  for (const run of runs) {
    assert.match(run, /final_verdict/);
    assert.doesNotMatch(run, /confidence \d+%/);
    assert.match(run, /volume ratio [\d.]+x\. /);
  }
});
