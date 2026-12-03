#!/usr/bin/env python3
"""
Split the master EBAS seal-script TrueType font (`assets/fonts/ebas927.ttf`)
into compact WOFF 1.0 unicode-range slices under `public/fonts/ebas/` plus
`public/fonts/ebas/font.css`.

Zero external dependencies (uses Python stdlib `struct`, `zlib`, `hashlib`).
"""

from __future__ import annotations

import hashlib
import math
import os
import shutil
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_TTF = ROOT / "assets" / "fonts" / "ebas927.ttf"
OUT_DIR = ROOT / "public" / "fonts" / "ebas"

# Characters used in built-in seal templates and very common seal suffixes/stamps,
# placed into slice 00 so common seals only fetch a single ~40-60 KB font slice.
PRIORITY_CHARS = (
    " 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
    "之印章記记斋齋堂館馆閣阁軒轩居室書书畫画珍賞赏藏臧清風风明月"
    "吉祥如意得大自在靜静觀观一期會会雅墨香陳陈林沈文淵渊商行遠远"
    "鈴铃木高橋桥青葉叶株式會社朝日事金敏秀李瑞妍代表理事超级酷炫科技有限公"
    "司合同專用發发票稅税號号檢检驗验作廢废格質质員员某某財财务電电话"
)

# Composite glyph flags (OpenType spec)
ARG_1_AND_2_ARE_WORDS = 0x0001
MORE_COMPONENTS = 0x0020
WE_HAVE_A_SCALE = 0x0008
WE_HAVE_AN_X_AND_Y_SCALE = 0x0040
WE_HAVE_A_TWO_BY_TWO = 0x0080

SLICE_TARGET_CODEPOINTS = 140


def pad4(data: bytes) -> bytes:
    rem = len(data) % 4
    return data if rem == 0 else data + b"\x00" * (4 - rem)


def sfnt_checksum(data: bytes) -> int:
    padded = pad4(data)
    words = struct.unpack(f">{len(padded) // 4}I", padded)
    return sum(words) & 0xFFFFFFFF


def parse_ttf_tables(raw: bytes) -> dict[str, bytes]:
    sfnt_ver, num_tables = struct.unpack(">IH", raw[:6])
    if sfnt_ver != 0x00010000:
        raise ValueError(f"Unsupported sfnt version: {hex(sfnt_ver)}")
    tables: dict[str, bytes] = {}
    for i in range(num_tables):
        tag_b, _csum, offset, length = struct.unpack(
            ">4sIII", raw[12 + i * 16 : 28 + i * 16]
        )
        tables[tag_b.decode("latin1")] = raw[offset : offset + length]
    return tables


def parse_cmap_format4(cmap_bytes: bytes) -> dict[int, int]:
    _version, num_subtables = struct.unpack(">HH", cmap_bytes[:4])
    sub_offset = None
    for i in range(num_subtables):
        pid, eid, off = struct.unpack(">HHI", cmap_bytes[4 + i * 8 : 12 + i * 8])
        fmt = struct.unpack(">H", cmap_bytes[off : off + 2])[0]
        if fmt == 4 and (pid, eid) in ((3, 1), (0, 3)):
            sub_offset = off
            if (pid, eid) == (3, 1):
                break
    if sub_offset is None:
        raise ValueError("No Unicode BMP format 4 cmap subtable found")

    sub = cmap_bytes[sub_offset:]
    _fmt, length, _lang, seg_count_x2 = struct.unpack(">HHHH", sub[:8])
    sub = sub[:length]
    seg_count = seg_count_x2 // 2
    pos = 14
    end_codes = struct.unpack(f">{seg_count}H", sub[pos : pos + seg_count_x2])
    pos += seg_count_x2 + 2  # skip reservedPad
    start_codes = struct.unpack(f">{seg_count}H", sub[pos : pos + seg_count_x2])
    pos += seg_count_x2
    id_deltas = struct.unpack(f">{seg_count}h", sub[pos : pos + seg_count_x2])
    pos += seg_count_x2
    id_range_offsets_pos = pos
    id_range_offsets = struct.unpack(f">{seg_count}H", sub[pos : pos + seg_count_x2])

    mapping: dict[int, int] = {}
    for seg_idx in range(seg_count):
        start = start_codes[seg_idx]
        end = end_codes[seg_idx]
        if start == 0xFFFF and end == 0xFFFF:
            continue
        delta = id_deltas[seg_idx]
        rof = id_range_offsets[seg_idx]
        for cp in range(start, end + 1):
            if rof == 0:
                gid = (cp + delta) & 0xFFFF
            else:
                glyph_idx_offset = (
                    id_range_offsets_pos + seg_idx * 2 + rof + (cp - start) * 2
                )
                gid = struct.unpack(">H", sub[glyph_idx_offset : glyph_idx_offset + 2])[0]
                if gid != 0:
                    gid = (gid + delta) & 0xFFFF
            if gid != 0:
                mapping[cp] = gid
    return mapping


def parse_glyf_and_hmtx(
    tables: dict[str, bytes],
) -> tuple[list[bytes], list[tuple[int, int]]]:
    head = tables["head"]
    index_to_loc_fmt = struct.unpack(">h", head[50:52])[0]
    num_glyphs = struct.unpack(">H", tables["maxp"][4:6])[0]
    num_hmetrics = struct.unpack(">H", tables["hhea"][34:36])[0]

    loca = tables["loca"]
    if index_to_loc_fmt == 0:
        offsets = [
            o * 2 for o in struct.unpack(f">{num_glyphs + 1}H", loca[: (num_glyphs + 1) * 2])
        ]
    else:
        offsets = list(struct.unpack(f">{num_glyphs + 1}I", loca[: (num_glyphs + 1) * 4]))

    glyf = tables["glyf"]
    glyph_blobs = [glyf[offsets[i] : offsets[i + 1]] for i in range(num_glyphs)]

    hmtx = tables["hmtx"]
    metrics: list[tuple[int, int]] = []
    last_aw = 0
    for i in range(num_hmetrics):
        aw, lsb = struct.unpack(">Hh", hmtx[i * 4 : (i + 1) * 4])
        last_aw = aw
        metrics.append((aw, lsb))
    rem_pos = num_hmetrics * 4
    for i in range(num_glyphs - num_hmetrics):
        (lsb,) = struct.unpack(">h", hmtx[rem_pos + i * 2 : rem_pos + (i + 1) * 2])
        metrics.append((last_aw, lsb))

    return glyph_blobs, metrics


def get_composite_components(glyph_data: bytes) -> list[int]:
    if len(glyph_data) < 10:
        return []
    (num_contours,) = struct.unpack(">h", glyph_data[:2])
    if num_contours >= 0:
        return []
    pos = 10
    components: list[int] = []
    while pos + 4 <= len(glyph_data):
        flags, comp_gid = struct.unpack(">HH", glyph_data[pos : pos + 4])
        components.append(comp_gid)
        pos += 4
        pos += 4 if (flags & ARG_1_AND_2_ARE_WORDS) else 2
        if flags & WE_HAVE_A_SCALE:
            pos += 2
        elif flags & WE_HAVE_AN_X_AND_Y_SCALE:
            pos += 4
        elif flags & WE_HAVE_A_TWO_BY_TWO:
            pos += 8
        if not (flags & MORE_COMPONENTS):
            break
    return components


def remap_composite_glyph(glyph_data: bytes, gid_map: dict[int, int]) -> bytes:
    if len(glyph_data) < 10:
        return glyph_data
    (num_contours,) = struct.unpack(">h", glyph_data[:2])
    if num_contours >= 0:
        return glyph_data
    buf = bytearray(glyph_data)
    pos = 10
    while pos + 4 <= len(buf):
        flags, comp_gid = struct.unpack(">HH", buf[pos : pos + 4])
        struct.pack_into(">H", buf, pos + 2, gid_map[comp_gid])
        pos += 4
        pos += 4 if (flags & ARG_1_AND_2_ARE_WORDS) else 2
        if flags & WE_HAVE_A_SCALE:
            pos += 2
        elif flags & WE_HAVE_AN_X_AND_Y_SCALE:
            pos += 4
        elif flags & WE_HAVE_A_TWO_BY_TWO:
            pos += 8
        if not (flags & MORE_COMPONENTS):
            break
    return bytes(buf)


def build_cmap_format4(cp_to_new_gid: dict[int, int]) -> bytes:
    sorted_items = sorted(cp_to_new_gid.items())
    # Group contiguous codepoint runs with constant delta OR general runs
    segments: list[tuple[int, int, list[int]]] = []
    for cp, gid in sorted_items:
        if segments and cp == segments[-1][1] + 1:
            start, _end, gids = segments[-1]
            gids.append(gid)
            segments[-1] = (start, cp, gids)
        else:
            segments.append((cp, cp, [gid]))
    segments.append((0xFFFF, 0xFFFF, [0]))

    seg_count = len(segments)
    seg_count_x2 = seg_count * 2
    entry_selector = int(math.floor(math.log2(seg_count))) if seg_count > 0 else 0
    search_range = (1 << entry_selector) * 2
    range_shift = seg_count_x2 - search_range

    end_codes: list[int] = []
    start_codes: list[int] = []
    id_deltas: list[int] = []
    id_range_offsets: list[int] = []
    glyph_id_array: list[int] = []

    for idx, (start, end, gids) in enumerate(segments):
        end_codes.append(end)
        start_codes.append(start)
        if start == 0xFFFF:
            id_deltas.append(1)
            id_range_offsets.append(0)
            continue
        # Check if constant delta works across the whole segment
        first_delta = (gids[0] - start) & 0xFFFF
        if all(((cp + first_delta) & 0xFFFF) == g for cp, g in zip(range(start, end + 1), gids)):
            if first_delta >= 0x8000:
                first_delta -= 0x10000
            id_deltas.append(first_delta)
            id_range_offsets.append(0)
        else:
            id_deltas.append(0)
            # Offset in bytes from current idRangeOffset word to glyphIdArray entry
            remaining_rof_words = seg_count - idx
            rof_bytes = (remaining_rof_words + len(glyph_id_array)) * 2
            id_range_offsets.append(rof_bytes)
            glyph_id_array.extend(gids)

    subtable_body = (
        struct.pack(f">{seg_count}H", *end_codes)
        + struct.pack(">H", 0)
        + struct.pack(f">{seg_count}H", *start_codes)
        + struct.pack(f">{seg_count}h", *id_deltas)
        + struct.pack(f">{seg_count}H", *id_range_offsets)
        + (struct.pack(f">{len(glyph_id_array)}H", *glyph_id_array) if glyph_id_array else b"")
    )
    subtable_len = 14 + len(subtable_body)
    subtable = (
        struct.pack(
            ">HHHHHHH",
            4,
            subtable_len,
            0,
            seg_count_x2,
            search_range,
            entry_selector,
            range_shift,
        )
        + subtable_body
    )
    # Emit (0, 3) Unicode BMP and (3, 1) Windows Unicode BMP sharing the subtable
    sub_offset = 4 + 2 * 8
    header = struct.pack(
        ">HHHHIHHI",
        0,
        2,
        0,
        3,
        sub_offset,
        3,
        1,
        sub_offset,
    )
    return header + subtable


def build_woff_subset(
    orig_tables: dict[str, bytes],
    glyph_blobs: list[bytes],
    metrics: list[tuple[int, int]],
    slice_cmap: dict[int, int],
) -> bytes:
    # 1. Closure over composite glyphs (always include GID 0 = .notdef)
    needed_gids: set[int] = {0}
    queue = list(slice_cmap.values())
    while queue:
        gid = queue.pop()
        if gid in needed_gids:
            continue
        needed_gids.add(gid)
        for comp_gid in get_composite_components(glyph_blobs[gid]):
            if comp_gid not in needed_gids:
                queue.append(comp_gid)

    ordered_old_gids = sorted(needed_gids)
    gid_map = {old_gid: new_gid for new_gid, old_gid in enumerate(ordered_old_gids)}
    num_new_glyphs = len(ordered_old_gids)

    # 2. Rebuild glyf & long-format loca (4-byte aligned glyph entries)
    glyf_parts: list[bytes] = []
    loca_offsets: list[int] = [0]
    curr_off = 0
    for old_gid in ordered_old_gids:
        remapped = pad4(remap_composite_glyph(glyph_blobs[old_gid], gid_map))
        glyf_parts.append(remapped)
        curr_off += len(remapped)
        loca_offsets.append(curr_off)

    new_glyf = b"".join(glyf_parts)
    if len(new_glyf) == 0:
        new_glyf = b"\x00\x00\x00\x00"
    new_loca = struct.pack(f">{num_new_glyphs + 1}I", *loca_offsets)

    # 3. Rebuild hmtx & hhea
    new_hmtx = b"".join(
        struct.pack(">Hh", *metrics[old_gid]) for old_gid in ordered_old_gids
    )
    hhea_buf = bytearray(orig_tables["hhea"])
    struct.pack_into(">H", hhea_buf, 34, num_new_glyphs)
    new_hhea = bytes(hhea_buf)

    # 4. Update maxp
    maxp_buf = bytearray(orig_tables["maxp"])
    struct.pack_into(">H", maxp_buf, 4, num_new_glyphs)
    new_maxp = bytes(maxp_buf)

    # 5. Rebuild cmap
    cp_to_new_gid = {cp: gid_map[old_gid] for cp, old_gid in slice_cmap.items()}
    new_cmap = build_cmap_format4(cp_to_new_gid)

    # 6. Compact post v3.0 (32 bytes, omits PostScript glyph names)
    orig_post = orig_tables["post"]
    new_post = struct.pack(">I", 0x00030000) + orig_post[4:32]

    # 7. Update OS/2 ulUnicodeRange / usFirstCharIndex / usLastCharIndex
    os2_buf = bytearray(orig_tables["OS/2"])
    if len(os2_buf) >= 68 and cp_to_new_gid:
        min_cp = min(cp_to_new_gid.keys())
        max_cp = min(0xFFFF, max(cp_to_new_gid.keys()))
        struct.pack_into(">HH", os2_buf, 64, min_cp, max_cp)
    new_os2 = bytes(os2_buf)

    # 8. Prepare head (indexToLocFormat = 1, checkSumAdjustment = 0 initially)
    head_buf = bytearray(orig_tables["head"])
    struct.pack_into(">I", head_buf, 8, 0)
    struct.pack_into(">h", head_buf, 50, 1)

    subset_tables: dict[str, bytes] = {
        "OS/2": new_os2,
        "cmap": new_cmap,
        "glyf": new_glyf,
        "head": bytes(head_buf),
        "hhea": new_hhea,
        "hmtx": new_hmtx,
        "loca": new_loca,
        "maxp": new_maxp,
        "name": orig_tables["name"],
        "post": new_post,
    }
    for opt_tag in ("cvt ", "gasp"):
        if opt_tag in orig_tables:
            subset_tables[opt_tag] = orig_tables[opt_tag]

    sorted_tags = sorted(subset_tables.keys())
    num_tables = len(sorted_tags)
    entry_sel = int(math.floor(math.log2(num_tables)))
    search_rng = (1 << entry_sel) * 16
    rng_shift = num_tables * 16 - search_rng

    # Compute exact SFNT directory & head.checkSumAdjustment so OTS verification passes
    sfnt_offset = 12 + 16 * num_tables
    table_checksums: dict[str, int] = {}
    sfnt_dir_entries: list[bytes] = []
    for tag in sorted_tags:
        tdata = subset_tables[tag]
        csum = sfnt_checksum(tdata)
        table_checksums[tag] = csum
        sfnt_dir_entries.append(
            struct.pack(">4sIII", tag.encode("latin1"), csum, sfnt_offset, len(tdata))
        )
        sfnt_offset += len(pad4(tdata))

    total_sfnt_size = sfnt_offset
    sfnt_header = struct.pack(
        ">IHHHH", 0x00010000, num_tables, search_rng, entry_sel, rng_shift
    )
    sfnt_sum = (
        sfnt_checksum(sfnt_header + b"".join(sfnt_dir_entries))
        + sum(table_checksums.values())
    ) & 0xFFFFFFFF
    checksum_adjustment = (0xB1B0AFBA - sfnt_sum) & 0xFFFFFFFF
    struct.pack_into(">I", head_buf, 8, checksum_adjustment)
    subset_tables["head"] = bytes(head_buf)

    # 9. Pack WOFF 1.0 container (W3C WOFF 1.0 specification)
    woff_data_offset = 44 + 20 * num_tables
    woff_dir_entries: list[bytes] = []
    woff_table_blocks: list[bytes] = []

    for tag in sorted_tags:
        raw_table = subset_tables[tag]
        orig_len = len(raw_table)
        compressed = zlib.compress(raw_table, 9)
        if len(compressed) < orig_len:
            stored = compressed
            comp_len = len(compressed)
        else:
            stored = raw_table
            comp_len = orig_len
        padded_block = pad4(stored)
        woff_dir_entries.append(
            struct.pack(
                ">4sIIII",
                tag.encode("latin1"),
                woff_data_offset,
                comp_len,
                orig_len,
                table_checksums[tag],
            )
        )
        woff_table_blocks.append(padded_block)
        woff_data_offset += len(padded_block)

    woff_header = struct.pack(
        ">4sIIHHIHHIIIII",
        b"wOFF",
        0x00010000,
        woff_data_offset,
        num_tables,
        0,
        total_sfnt_size,
        1,
        0,
        0,
        0,
        0,
        0,
        0,
    )
    return woff_header + b"".join(woff_dir_entries) + b"".join(woff_table_blocks)


def format_unicode_range(codepoints: list[int]) -> str:
    cps = sorted(codepoints)
    ranges: list[str] = []
    start = prev = cps[0]
    for cp in cps[1:]:
        if cp == prev + 1:
            prev = cp
        else:
            ranges.append(
                f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}"
            )
            start = prev = cp
    ranges.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
    return ", ".join(ranges)


def main() -> None:
    if not SRC_TTF.exists():
        raise FileNotFoundError(f"Master font not found at {SRC_TTF}")

    raw_ttf = SRC_TTF.read_bytes()
    orig_tables = parse_ttf_tables(raw_ttf)
    full_cmap = parse_cmap_format4(orig_tables["cmap"])
    glyph_blobs, metrics = parse_glyf_and_hmtx(orig_tables)

    priority_cps = sorted(
        {ord(ch) for ch in PRIORITY_CHARS if ord(ch) in full_cmap}
    )
    priority_set = set(priority_cps)
    remaining_cps = sorted(cp for cp in full_cmap.keys() if cp not in priority_set)

    slices: list[list[int]] = []
    if priority_cps:
        slices.append(priority_cps)
    for i in range(0, len(remaining_cps), SLICE_TARGET_CODEPOINTS):
        slices.append(remaining_cps[i : i + SLICE_TARGET_CODEPOINTS])

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    css_blocks: list[str] = [
        "/* Auto-generated by scripts/split-seal-font.py — DO NOT EDIT MANUALLY */"
    ]
    total_woff_bytes = 0

    for idx, cps in enumerate(slices):
        slice_map = {cp: full_cmap[cp] for cp in cps}
        woff_bytes = build_woff_subset(orig_tables, glyph_blobs, metrics, slice_map)
        digest = hashlib.sha256(woff_bytes).hexdigest()[:8]
        filename = f"ebas-{idx:02d}.{digest}.woff"
        (OUT_DIR / filename).write_bytes(woff_bytes)
        total_woff_bytes += len(woff_bytes)

        urange = format_unicode_range(cps)
        css_blocks.append(
            "@font-face {\n"
            '  font-family: "EBAS";\n'
            f'  src: url("/fonts/ebas/{filename}") format("woff");\n'
            "  font-weight: 400;\n"
            "  font-style: normal;\n"
            "  font-display: swap;\n"
            f"  unicode-range: {urange};\n"
            "}"
        )

    css_path = OUT_DIR / "font.css"
    css_content = "\n\n".join(css_blocks) + "\n"
    css_path.write_text(css_content, encoding="utf-8")
    (ROOT / "src" / "app" / "ebas.css").write_text(css_content, encoding="utf-8")
    os.chmod(__file__, 0o755)

    slice0_kb = len(list(OUT_DIR.glob("ebas-00.*.woff"))[0].read_bytes()) / 1024
    print(
        f"[split-seal-font] Split {len(full_cmap)} glyphs into {len(slices)} WOFF slices "
        f"(total {total_woff_bytes / 1024 / 1024:.2f} MB vs {len(raw_ttf) / 1024 / 1024:.2f} MB TTF; "
        f"priority slice 00 = {slice0_kb:.1f} KB)."
    )


if __name__ == "__main__":
    main()
