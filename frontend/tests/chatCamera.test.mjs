import test from "node:test";
import assert from "node:assert/strict";
import { captureChatPhoto } from "../src/utils/chatCamera.js";

const allowed = { granted: true, canAskAgain: true };
const askable = { granted: false, canAskAgain: true };
const blocked = { granted: false, canAskAgain: false };
const photo = { uri: "file:///photo.jpg", width: 1200, height: 900 };
const active = () => true;

function camera(initial, reply, result = { canceled: false, assets: [photo] }) {
  const calls = [];
  return {
    calls,
    async getCameraPermissionsAsync() { calls.push("check"); return initial; },
    async requestCameraPermissionsAsync() { calls.push("ask"); return reply; },
    async launchCameraAsync(options) {
      calls.push("camera");
      assert.deepEqual(options.mediaTypes, ["images"]);
      return result;
    },
  };
}

test("a grant opens the camera on the same tap and returns a photo for review", async () => {
  const picker = camera(askable, allowed);
  assert.deepEqual(await captureChatPhoto(picker, active), { status: "captured", photo });
  assert.deepEqual(picker.calls, ["check", "ask", "camera"]);
});

test("existing access skips the prompt and cancelling the camera leaves the draft alone", async () => {
  const picker = camera(allowed, null, { canceled: true, assets: null });
  assert.equal(await captureChatPhoto(picker, active), null);
  assert.deepEqual(picker.calls, ["check", "camera"]);
});

test("denial stops before capture and distinguishes retry from opening settings", async () => {
  for (const [reply, status] of [[askable, "denied"], [blocked, "blocked"]]) {
    const picker = camera(askable, reply);
    assert.deepEqual(await captureChatPhoto(picker, active), { status });
    assert.deepEqual(picker.calls, ["check", "ask"]);
  }
});

test("a permanent denial never prompts again and a change in Settings is picked up", async () => {
  const picker = camera(blocked);
  assert.deepEqual(await captureChatPhoto(picker, active), { status: "blocked" });
  assert.deepEqual(picker.calls, ["check"]);
  picker.getCameraPermissionsAsync = async () => allowed;
  assert.equal((await captureChatPhoto(picker, active)).status, "captured");
  assert.deepEqual(picker.calls, ["check", "camera"]);
});

test("leaving a chat cancels the next step or discards its late camera result", async () => {
  for (const step of ["check", "ask", "camera"]) {
    const picker = camera(askable, allowed);
    assert.equal(await captureChatPhoto(picker, () => !picker.calls.includes(step)), null);
    assert.equal(picker.calls.at(-1), step);
  }
});
