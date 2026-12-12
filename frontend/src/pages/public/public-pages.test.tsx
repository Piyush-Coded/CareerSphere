import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

vi.mock("@/features/auth/auth-context", () => ({
  useAuth: () => ({ status: "anonymous", user: null }),
  roleHome: () => "/login",
}));

import { HomePage } from "./HomePage";
import { FeaturesPage } from "./FeaturesPage";
import { HowItWorksPage } from "./HowItWorksPage";
import { ForStudentsPage } from "./ForStudentsPage";
import { ForRecruitersPage } from "./ForRecruitersPage";
import { AboutPage } from "./AboutPage";

function renderPage(ui: ReactNode) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("public pages", () => {
  it("renders the home page value proposition and CTAs", () => {
    renderPage(<HomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/move with clarity/i);
    expect(screen.getAllByRole("link", { name: /start as a student/i }).length).toBeGreaterThan(0);
  });

  it("renders the features page", () => {
    renderPage(<FeaturesPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/no disconnected tools/i);
  });

  it("renders the how it works page", () => {
    renderPage(<HowItWorksPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/from start to offer/i);
  });

  it("renders the for students page", () => {
    renderPage(<ForStudentsPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/apply with intent/i);
  });

  it("renders the for recruiters page", () => {
    renderPage(<ForRecruitersPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/not a pile of tabs/i);
  });

  it("renders the about page", () => {
    renderPage(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/visible progress/i);
  });
});
