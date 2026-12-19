// SPDX-License-Identifier: GPL-3.0-or-later
// A ZIP reader for the tests: stored entries only (the savegame export writes no compression), by
// the central directory. Gives [{ name, data, mtime }] with mtime from the extended timestamp (0x5455)
// when there is one, in ms.
'use strict';

function readZip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a ZIP (no end of central directory)');
  const n = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const out = [];
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('bad central directory entry ' + k);
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    let mtime = null;
    for (let x = p + 46 + nl; x < p + 46 + nl + xl;) {
      const id = v.getUint16(x, true), len = v.getUint16(x + 2, true);
      if (id === 0x5455 && len >= 5 && (u8[x + 4] & 1)) mtime = v.getUint32(x + 5, true) * 1000;
      x += 4 + len;
    }
    if (method !== 0) throw new Error(name + ': compressed (method ' + method + '), the export stores');
    const data = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
    out.push({ name, data: u8.slice(data, data + size), mtime });
    p += 46 + nl + xl + cl;
  }
  return out;
}
