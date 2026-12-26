import { describe, expect, it } from "vitest";
import { toMapping, topicHash } from "./topic-names";

const list = [{ subject: "PBM", topic: "Semantik" }, { subject: "PBM", topic: "Makna Semantik" }, { subject: "PU", topic: "Silogisme" }];

describe("toMapping", () => {
  it("menerima gabungan dari kata yang sudah ada", () => {
    expect(toMapping({ mapping: [{ id: 1, name: "Semantik" }] }, list)).toEqual({ "PBM|makna semantik": "Semantik" });
  });
  it("menolak nama karangan, lintas subtes, dan id asing", () => {
    const mapping = [{ id: 0, name: "Morfologi" }, { id: 1, name: "Silogisme" }, { id: 9, name: "Semantik" }];
    expect(toMapping({ mapping }, list)).toEqual({});
    expect(toMapping(null, list)).toEqual({});
  });
  it("hash tidak bergantung urutan", () => {
    expect(topicHash(list)).toBe(topicHash([...list].reverse()));
  });
});
