import { describe, it, expect } from "vitest";
import { GET } from "@/app/api/health/route";

describe("Health API Endpoint", () => {
  it("returns 200 with service metadata", async () => {
    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.status).toBe("ok");
    expect(data.service).toBe("docuground-api");
    expect(data.version).toBe("1.0.0");
    expect(data.timestamp).toBeDefined();
  });
});

