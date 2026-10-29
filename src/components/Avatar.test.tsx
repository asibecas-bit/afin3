import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PersonAvatar } from "./Avatar";
afterEach(cleanup);
it("renders the photo beside a name and falls back to initials if the image fails", () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(["person-avatar", "me"], "https://example.invalid/photo.webp");
  const { container } = render(
    <QueryClientProvider client={qc}>
      <PersonAvatar id="me" name="Ana Sol" />
      <span>Ana Sol</span>
    </QueryClientProvider>,
  );
  const image = container.querySelector("img")!;
  expect(image).toHaveAttribute("src", "https://example.invalid/photo.webp");
  fireEvent.error(image);
  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByText("AS")).toBeInTheDocument();
});
