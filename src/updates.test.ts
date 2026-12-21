// The backend leaves the updater out for a portable copy (its installer would land
// over the portable folder): the interface answers from the portable flag instead.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Update } from "@tauri-apps/plugin-updater";

const mocks = vi.hoisted(() => ({
  portable: true,
  invoke: vi.fn(),
  check: vi.fn(),
  relaunch: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: mocks.check }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: mocks.relaunch }));
vi.mock("./settings", () => ({
  getSettings: vi.fn(async () => ({ checkUpdates: true, lastUpdateCheck: 0 })),
  saveSettings: vi.fn(),
}));
vi.mock("./debug", () => ({ debugLog: vi.fn() }));

import { checkForUpdate, installUpdate, isPortable, updateState } from "./updates";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.invoke.mockImplementation(
    async (cmd: string) => (cmd === "portable_mode" ? mocks.portable : undefined),
  );
  updateState.available = null;
  updateState.checking = false;
  updateState.progress = null;
  updateState.message = "";
});

describe("portable copy", () => {
  it("answers a manual check itself, without the updater", async () => {
    await checkForUpdate(true);
    expect(mocks.check).not.toHaveBeenCalled();
    expect(updateState.message).toBe(
      "Portable version: update it by extracting the new portable ZIP over its folder. The in-app updater is not part of it.",
    );
  });

  it("stays quiet on the daily check", async () => {
    await checkForUpdate(false);
    expect(updateState.message).toBe("");
    expect(mocks.check).not.toHaveBeenCalled();
  });

  it("reports portable to the interface", async () => {
    await expect(isPortable()).resolves.toBe(true);
  });

  it("installs nothing", async () => {
    await installUpdate();
    expect(mocks.relaunch).not.toHaveBeenCalled();
  });
});

describe("installed copy", () => {
  it("asks the updater and offers the found version", async () => {
    mocks.portable = false;
    mocks.check.mockResolvedValueOnce({ version: "0.6.0" } as unknown as Update);
    await checkForUpdate(true);
    expect(mocks.check).toHaveBeenCalledOnce();
    expect(updateState.available?.version).toBe("0.6.0");
    expect(updateState.message).toBe("Version 0.6.0 is available.");
  });
});
