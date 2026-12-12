/** Test setup: removes rendered components after each test so tests don't see each other's output. */
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
