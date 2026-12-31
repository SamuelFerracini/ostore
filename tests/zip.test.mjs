import test from "node:test";
import assert from "node:assert/strict";
import { crc32, zipParts } from "../app/utils/zip.js";

const bytes = (text) => new TextEncoder().encode(text);

test("crc32 gives the standard check value", () => {
  assert.equal(crc32(bytes("123456789")), 0xcbf43926);
});

test("the directory points at each stored file", () => {
  const files = [
    { name: "a.png", data: bytes("first") },
    { name: "b.png", data: bytes("second!") },
  ];
  const zip = Buffer.concat(zipParts(files));
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  assert.equal(zip.readUInt16LE(end + 10), 2);
  let at = zip.readUInt32LE(end + 16);
  for (const { name, data } of files) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    assert.equal(zip.readUInt32LE(at + 16), crc32(data));
    const local = zip.readUInt32LE(at + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + name.length;
    assert.equal(zip.toString("utf8", local + 30, start), name);
    assert.deepEqual(zip.subarray(start, start + data.length), Buffer.from(data));
    at += 46 + name.length;
  }
  assert.equal(at, end);
});
