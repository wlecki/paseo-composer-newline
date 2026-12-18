import assert from "node:assert/strict";
import { test } from "node:test";
import { isNewlineKey } from "../client/keys.ts";

const press = (key: string, held = {}) =>
  isNewlineKey({ key, ctrlKey: false, altKey: false, metaKey: false, isComposing: false, ...held });

test("accepts Ctrl+J with and without Shift", () => {
  assert.equal(press("j", { ctrlKey: true }), true);
  assert.equal(press("J", { ctrlKey: true }), true);
});

test("ignores other keys", () => {
  assert.equal(press("j"), false);
  assert.equal(press("k", { ctrlKey: true }), false);
  assert.equal(press("j", { metaKey: true }), false);
  assert.equal(press("j", { ctrlKey: true, altKey: true }), false);
  assert.equal(press("j", { ctrlKey: true, isComposing: true }), false);
});
