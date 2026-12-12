import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import QualityControl from "./quality-control";
import { QualityProvider } from "./quality-store";

test("QC1: the control offers Low, Medium and High, with Medium selected at first", () => {
  // Arrange
  localStorage.clear();
  window.history.replaceState({}, "", "/hero-preview");

  // Act
  render(
    <QualityProvider>
      <QualityControl />
    </QualityProvider>,
  );

  // Assert
  expect(screen.getByRole("radio", { name: "Low" })).toBeDefined();
  expect(screen.getByRole("radio", { name: "High" })).toBeDefined();
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Medium" }).checked,
  ).toBe(true);
});

test("QC2: choosing Low selects it and saves the choice", () => {
  // Arrange
  localStorage.clear();
  window.history.replaceState({}, "", "/hero-preview");
  render(
    <QualityProvider>
      <QualityControl />
    </QualityProvider>,
  );

  // Act
  fireEvent.click(screen.getByRole("radio", { name: "Low" }));

  // Assert
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Low" }).checked,
  ).toBe(true);
  expect(localStorage.getItem("hero-quality")).toBe("low");
});

test("QC3: a saved choice is selected again on the next visit", () => {
  // Arrange
  localStorage.clear();
  localStorage.setItem("hero-quality", "high");
  window.history.replaceState({}, "", "/hero-preview");

  // Act
  render(
    <QualityProvider>
      <QualityControl />
    </QualityProvider>,
  );

  // Assert
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "High" }).checked,
  ).toBe(true);
});

test("QC4: ?q=low in the address selects Low even when another level is saved", () => {
  // Arrange
  localStorage.clear();
  localStorage.setItem("hero-quality", "high");
  window.history.replaceState({}, "", "/hero-preview?q=low");

  // Act
  render(
    <QualityProvider>
      <QualityControl />
    </QualityProvider>,
  );

  // Assert
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Low" }).checked,
  ).toBe(true);
});
