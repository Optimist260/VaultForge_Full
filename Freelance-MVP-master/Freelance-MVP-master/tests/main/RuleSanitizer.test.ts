import { describe, expect, it } from "vitest";
import {
  assertRulesArePersistable,
  sanitizeRulesForPersistence
} from "../../src/main/services/RuleSanitizer";

describe("sanitizeRulesForPersistence", () => {
  it("keeps enforceable rules and removes code-like lines", () => {
    const result = sanitizeRulesForPersistence([
      "Rule 1: Synchronize with the STM32 bootloader before flash erase or memory write operations",
      "#define STM32_ACK 0x79",
      "if (!otaInProgress) { // Only forward data if not doing OTA",
      "Check HAL status codes for every call"
    ]);

    expect(result).toEqual([
      "Synchronize with the STM32 bootloader before flash erase or memory write operations",
      "Must check HAL status codes for every call"
    ]);
  });

  it("rewrites weak descriptive lines into enforceable rules when possible", () => {
    const result = sanitizeRulesForPersistence([
      "The system manages Wi-Fi connection and bootloader sync.",
      "Open a storage namespace called wifi_backup in Read-Only mode (true)"
    ]);

    expect(result).toEqual([
      "The firmware must manage Wi-Fi connection and bootloader sync according to the documented operating sequence",
      "Open storage namespace wifi_backup in read-only mode before loading persisted settings"
    ]);
  });

  it("rejects undersized rule sets before persistence", () => {
    expect(() =>
      assertRulesArePersistable([
        "Synchronize with the STM32 bootloader before flash erase or memory write operations",
        "Check HAL status codes for every call",
        "Validate timeout handling before retrying a packet",
        "Disable interrupts before writing shared buffers",
        "Open storage namespace config_backup in read-only mode before loading persisted settings"
      ])
    ).toThrow(/need at least 6/i);
  });

  it("rejects weak curated sets even when enough rules remain", () => {
    expect(() =>
      assertRulesArePersistable([
        "The system manages Wi-Fi connection and bootloader sync.",
        "The module provides UART retry handling for startup.",
        "The firmware supports checksum validation for incoming packets.",
        "The code handles flash erase sequencing for recovery.",
        "The system controls timeout behavior during pairing.",
        "The module manages interrupt handling for packet drains."
      ])
    ).toThrow(/confidence/i);
  });

  it("drops debug and packing implementation fragments", () => {
    const result = sanitizeRulesForPersistence([
      "Debug print: show buffer contents before flash write",
      "Pack payload immediately after header, no gaps",
      "Synchronize with the STM32 bootloader before flash erase or memory write operations",
      "Disable interrupts before writing shared buffers"
    ]);

    expect(result).toEqual([
      "Synchronize with the STM32 bootloader before flash erase or memory write operations",
      "Disable interrupts before writing shared buffers"
    ]);
  });

  it("rejects placeholder namespace rules without a concrete value", () => {
    const result = sanitizeRulesForPersistence([
      "Open storage namespace called in read-only mode before loading persisted settings",
      "Open storage namespace wifi_backup in read-only mode before loading persisted settings"
    ]);

    expect(result).toEqual([
      "Open storage namespace wifi_backup in read-only mode before loading persisted settings"
    ]);
  });

  it("normalizes imperative casing and requirement phrasing", () => {
    const result = sanitizeRulesForPersistence([
      "inspect packet and learn device ID from STM32 heartbeat"
    ]);

    expect(result).toEqual([
      "Must inspect packet and learn device ID from STM32 heartbeat"
    ]);
  });

  it("accepts workspace-generated sequencing rules", () => {
    const result = sanitizeRulesForPersistence([
      "Must parse potentially multiple framed packets in the buffered chunk and capture the first heartbeat",
      "Must send buffered packet if timeout occurred (no more bytes coming)",
      "Backup current settings before making changes",
      "Caches are clean and disabled before flash operation",
      "Full memory barrier and cache handling after flash operation",
      "Must stop writing further to avoid partial/corrupt storage"
    ]);

    expect(result.length).toBeGreaterThanOrEqual(6);
  });
});
