import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { StatsPage } from "./StatsPage";
import { mockApi } from "../api/mocks";

function renderAt(code: string) {
  return render(
    <MemoryRouter initialEntries={[`/stats/${code}`]}>
      <Routes>
        <Route path="/stats/:shortCode" element={<StatsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("StatsPage (Contract 3)", () => {
  it("renders totals, charts and referrers for a known code", async () => {
    const { links } = await mockApi.listLinks();
    const seeded = links.find((l) => l.total_clicks > 0)!;

    renderAt(seeded.short_code);

    // short_url shown verbatim
    expect(await screen.findByText(seeded.short_url)).toBeInTheDocument();
    expect(screen.getByText("Clicks over time")).toBeInTheDocument();
    expect(screen.getByText("Devices")).toBeInTheDocument();
    expect(screen.getByText("Top referrers")).toBeInTheDocument();
  });

  it("shows a friendly 404 for an unknown code", async () => {
    renderAt("totally-unknown-code");
    expect(
      await screen.findByText(/short link not found/i),
    ).toBeInTheDocument();
  });
});
