import { afterEach, describe, expect, it, vi } from "vitest";
import { createIamPasswordProvider } from "./iam-auth";

const options = {
  hostname: "db.example.rds.amazonaws.com",
  port: 5432,
  username: "docintel_app",
  region: "ap-south-1",
};

describe("createIamPasswordProvider", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds the signer with the connection details", () => {
    const createSigner = vi.fn(() => ({ getAuthToken: async () => "token" }));

    createIamPasswordProvider(options, createSigner);

    expect(createSigner).toHaveBeenCalledWith(options);
  });

  it("returns a fresh token every time a password is requested", async () => {
    const tokens = ["first", "second"];
    const getAuthToken = vi.fn(async () => tokens.shift() as string);
    const provider = createIamPasswordProvider(options, () => ({
      getAuthToken,
    }));

    expect(await provider()).toBe("first");
    expect(await provider()).toBe("second");
  });

  it("logs and rethrows when no token can be created", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("credentials unavailable");
    const provider = createIamPasswordProvider(options, () => ({
      getAuthToken: async () => {
        throw failure;
      },
    }));

    await expect(provider()).rejects.toBe(failure);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});