import { describe, expect, it } from "vitest";
import { z } from "zod";
import "../zod-sans-eval";

describe("zod sans eval", () => {
  it("zod n'essaie plus new Function, refusé par la CSP", () => {
    expect(z.config().jitless).toBe(true);
  });
});
