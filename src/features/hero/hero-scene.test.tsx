import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import HeroScene from "./hero-scene";

test("HS1: a browser without WebGL2 sees a note instead of the scene", () => {
  // Arrange
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

  // Act
  render(<HeroScene />);

  // Assert
  expect(screen.getByRole("status")).toBeDefined();
  expect(screen.queryByRole("radiogroup")).toBeNull();
});
