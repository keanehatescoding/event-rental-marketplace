import { describe, expect, it } from "vitest";
import { withDeadline } from "../src/lib/with-deadline";

describe("withDeadline", () => {
  it("resolves with the value when the promise settles in time", async () => {
    await expect(withDeadline(Promise.resolve("ok"), 50)).resolves.toBe("ok");
  });

  it("rejects when the promise rejects in time", async () => {
    await expect(
      withDeadline(Promise.reject(new Error("boom")), 50),
    ).rejects.toThrow("boom");
  });

  it("rejects with a timeout when the promise is too slow", async () => {
    const never = new Promise<void>(() => {});
    await expect(withDeadline(never, 10)).rejects.toThrow(
      "health probe timed out",
    );
  });

  it("does not surface a late rejection from the original promise as unhandled", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);

    let rejectLater!: (reason: Error) => void;
    const slow = new Promise<void>((_, reject) => {
      rejectLater = reject;
    });

    await expect(withDeadline(slow, 10)).rejects.toThrow(
      "health probe timed out",
    );
    rejectLater(new Error("late db failure"));
    // Give Node a tick to surface an unhandled rejection if one would occur.
    await new Promise((resolve) => setTimeout(resolve, 0));

    process.off("unhandledRejection", onUnhandled);
    expect(unhandled).toEqual([]);
  });
});
