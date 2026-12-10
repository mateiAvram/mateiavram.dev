import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import RootLayout, { metadata } from "./layout";

// Google Fonts is an outside service: fixed class names stand in for it.
vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "font-geist-sans" }),
  Geist_Mono: () => ({ variable: "font-geist-mono" }),
}));

test("L1: every page has the owner's name as its browser title", () => {
  // Arrange
  const expectedTitle = "Matei Avram";

  // Act
  const title = metadata.title;

  // Assert
  expect(title).toBe(expectedTitle);
});

test("L2: every page has a description for search engines", () => {
  // Arrange
  const { description } = metadata;

  // Act
  const length = description?.trim().length ?? 0;

  // Assert
  expect(length).toBeGreaterThan(0);
});

test("L3: the layout shows the page's content in an English document", () => {
  // Arrange
  const layout = (
    <RootLayout params={Promise.resolve({})}>
      <p>Page content</p>
    </RootLayout>
  );

  // Act
  render(layout, { container: document });

  // Assert
  expect(screen.getByText("Page content")).toBeDefined();
  expect(document.documentElement.lang).toBe("en");
});
