import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "./page";

test("HP1: the home page shows the owner's name as its main heading", () => {
  // Arrange
  const page = <Home />;

  // Act
  render(page);

  // Assert
  expect(
    screen.getByRole("heading", { level: 1, name: "Matei Avram" }),
  ).toBeDefined();
});
