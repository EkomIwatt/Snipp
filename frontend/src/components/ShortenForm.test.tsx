import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShortenForm } from "./ShortenForm";

describe("ShortenForm (Contract 1)", () => {
  it("shows the API-provided short_url verbatim after a successful create", async () => {
    const user = userEvent.setup();
    render(<ShortenForm />);

    await user.type(
      screen.getByLabelText(/long url/i),
      "https://example.com/some/page",
    );
    await user.click(screen.getByRole("button", { name: /snip it/i }));

    const link = await screen.findByRole("link", { name: /localhost:8000/i });
    // displayed text is exactly the short_url, host included, not constructed
    expect(link).toHaveTextContent(/^http:\/\/localhost:8000\/\S+$/);
    expect(link).toHaveAttribute("href", link.textContent!.trim());
  });

  it("surfaces the contract 400 error message for an invalid URL", async () => {
    const user = userEvent.setup();
    render(<ShortenForm />);

    await user.type(screen.getByLabelText(/long url/i), "ftp://not-allowed");
    await user.click(screen.getByRole("button", { name: /snip it/i }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid URL. Must be a valid http(s) URL.",
      ),
    );
  });
});
