import test from "node:test";
import assert from "node:assert/strict";
import { localDayString, parseLocalDay, timeInputValue } from "../src/utils/calendarDate.js";

test("date pickers preserve the selected local day around midnight", () => {
  for (const hour of [0, 23]) {
    const day = new Date(2027, 0, 2, hour, 30);
    assert.equal(localDayString(day), "2027-01-02");
    assert.equal(parseLocalDay("2027-01-02").getDate(), 2);
  }
  assert.equal(localDayString(parseLocalDay("1960-02-29")), "1960-02-29");
  assert.equal(parseLocalDay("2027-02-29"), null);
  assert.equal(parseLocalDay(""), null);
});

test("existing event times round trip into web time fields", () => {
  assert.equal(timeInputValue("12:00 AM"), "00:00");
  assert.equal(timeInputValue("12:30 PM"), "12:30");
  assert.equal(timeInputValue("1:05\u202fpm"), "13:05");
  assert.equal(timeInputValue("19:45"), "19:45");
  for (const value of ["", null, "22:60", "13:00 PM"]) assert.equal(timeInputValue(value), "");
});
