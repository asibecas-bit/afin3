import { test } from "node:test";
import assert from "node:assert/strict";
import { invitationToken, validGroup } from "../src/lib/validation.ts";
const token = "a".repeat(64);
test("accepts actual afin3 invite links and raw tokens, never unrelated links or auth tokens", () => {
  assert.equal(invitationToken(" https://afin3.com/invitacion?codigo=" + token + " "), token);
  assert.equal(invitationToken("https://www.afin3.com/invitacion?codigo=" + token), token);
  assert.equal(invitationToken(token), token);
  for (const input of [
    "https://afin3.com.evil.test/invitacion?codigo=" + token,
    "http://afin3.com/invitacion?codigo=" + token,
    "https://afin3.com:9999/invitacion?codigo=" + token,
    "https://user:pass@afin3.com/invitacion?codigo=" + token,
    "https://afin3.com/auth?access_token=" + token,
    "https://evil.test/?codigo=" + token,
    "javascript:alert(1)",
    "short",
    "a".repeat(65),
    "https://afin3.com/invitacion#codigo=" + token,
  ])
    assert.equal(invitationToken(input), null, input);
});
test("validates trimmed create-group fields against the backend size boundaries", () => {
  assert.equal(validGroup("  Ajedrez ", "Un grupo para jugar.", "Juegos"), true);
  assert.equal(validGroup("ab", "Un grupo para jugar.", "Juegos"), false);
  assert.equal(validGroup("a".repeat(81), "Un grupo para jugar.", "Juegos"), false);
  assert.equal(validGroup("Cocina", "muy corto", "Otros"), false);
  assert.equal(validGroup("Cocina", "x".repeat(501), "Otros"), false);
  assert.equal(validGroup("Cocina", "Una descripcion valida", "x".repeat(41)), false);
});
