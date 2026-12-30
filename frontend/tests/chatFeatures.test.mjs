import test from "node:test";
import assert from "node:assert/strict";
import { albumRows, containsMessage, readablePhoto } from "../src/utils/chatAlbums.js";
import { dayWindow, localMinute, parseMinute } from "../src/utils/chatDates.js";

const photo = (messageId, fields) => ({
  messageId, senderId: 1, type: "image", content: String(messageId), albumId: "batch", ...fields,
});

test("an album keeps a link to each old-client photo and the first quote", () => {
  const rows = albumRows([photo(11, { replyTo: { messageId: 4 } }), photo(12), photo(13)]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].replyTo.messageId, 4);
  assert.equal(rows[0].messageId, 13);
  assert.deepEqual(rows[0].photos.map(m => m.messageId), [11, 12, 13]);
  assert.ok(containsMessage(rows[0], "11"));
  assert.ok(!containsMessage(rows[0], "14"));
});

test("ordinary images, dividers and individual actions keep their own rows", () => {
  for (const change of [{ albumId: null }, { senderId: 7 }, { albumId: "other" },
    { failed: true }, { pending: true }, { recalled: true }, { reported: true },
    { reactions: [{ key: "heart" }] }, { type: "date" }]) {
    assert.equal(albumRows([photo(1), photo(2, change), photo(3)]).length, 3);
  }
  assert.ok(!readablePhoto(photo(3, { reported: true })));
  assert.equal(albumRows([photo(1, { albumId: null }), photo(2, { albumId: null })]).length, 2);
});

test("search days use an exclusive next midnight and reject normalized dates", () => {
  const range = dayWindow("2028-02-29");
  assert.equal(localMinute(new Date(range.start)), "2028-02-29 00:00");
  assert.equal(localMinute(new Date(range.end)), "2028-03-01 00:00");
  assert.equal(dayWindow("2027-02-29"), null);
  assert.deepEqual(dayWindow(""), {});
});

test("scheduled local dates round trip and invalid times never roll into another day", () => {
  const minute = "2027-01-01 09:05";
  assert.equal(localMinute(parseMinute(minute)), minute);
  for (const invalid of ["2027-01-01 24:00", "2027-01-01 11:60", "2027-04-31 09:00", ""]) {
    assert.equal(parseMinute(invalid), null);
  }
});
