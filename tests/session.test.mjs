import assert from "node:assert/strict";
import {
  validateSession,
  sessionKey,
  emptySession,
} from "../lib/studySession.ts";
import { normalizeSearch } from "../lib/searchText.ts";
import { resolveTool } from "../app/spaces.ts";
const scope = {
  hadith: 1,
  madar: 7,
  people: [{ id: 3 }],
  routes: [{ id: 1 }, { id: 2 }, { id: 3, excluded: true }],
};
assert.notEqual(sessionKey(scope), sessionKey({ ...scope, hadith: 2 }));
assert.notEqual(sessionKey(scope), sessionKey({ ...scope, madar: 2 }));
assert.deepEqual(validateSession(null, scope), emptySession);
assert.deepEqual(
  validateSession(
    { narrator: 8, reference: 10, picks: [3, 9], pair: [1, 1] },
    scope,
  ),
  emptySession,
);
assert.deepEqual(validateSession({ pair: [1, 3] }, scope).pair, []);
assert.deepEqual(
  validateSession(
    { pair: [2, 1], picks: [1, 1, 2], narrator: 3, reference: 3 },
    scope,
  ),
  { ...emptySession, narrator: 3, reference: 3, pair: [2, 1], picks: [1, 2] },
);
assert.equal(normalizeSearch("  شُعْبَة  R٣٥ "), "شعبه r35");
for (const [prefix, tool] of Object.entries({
  person: "tree",
  critic: "critics",
  decision: "decisions",
  note: "ilal-notes",
}))
  assert.equal(resolveTool(prefix + "-3"), tool);
console.log(
  "Study isolation, route eligibility, Arabic search and deep links passed",
);
