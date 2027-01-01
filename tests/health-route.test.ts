import { beforeEach, describe, expect, it, vi } from "vitest";

const { connect, query, release } = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));

vi.mock("@/db", () => ({
  pool: { connect },
}));

import { GET } from "../src/app/api/health/route";

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    connect.mockResolvedValue({ query, release });
    query.mockResolvedValue({ rows: [{ "?column?": 1 }] });
  });

  it("returns ok when the database answers", async () => {
    const res = await GET();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(connect).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenNthCalledWith(1, "SET statement_timeout = 5000");
    expect(query).toHaveBeenNthCalledWith(2, "select 1");
    // The client is always discarded so a mutated/timed-out session cannot leak.
    expect(release).toHaveBeenCalledWith(true);
  });

  it("returns 503 and discards the client when the probe query fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(new Error("db down"));

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({ ok: false });
    expect(query).toHaveBeenNthCalledWith(1, "SET statement_timeout = 5000");
    expect(query).toHaveBeenNthCalledWith(2, "select 1");
    expect(release).toHaveBeenCalledWith(true);
    expect(consoleError).toHaveBeenCalledWith(
      "Health check failed: the database didn't answer",
      expect.any(Error),
    );
    consoleError.mockRestore();
  });

  it("returns 503 and discards the client when setting the statement timeout fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    query.mockRejectedValueOnce(new Error("timeout setup failed"));

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({ ok: false });
    expect(query).toHaveBeenNthCalledWith(1, "SET statement_timeout = 5000");
    expect(query).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledWith(true);
    consoleError.mockRestore();
  });

  it("returns 503 when connecting fails without releasing a client", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    connect.mockRejectedValueOnce(new Error("connect failed"));

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({ ok: false });
    expect(release).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
