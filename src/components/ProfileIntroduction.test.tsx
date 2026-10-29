import { setLanguage } from "@/i18n";
import { act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProfileIntroduction, MemberIntroduction } from "./ProfileIntroduction";
const api = vi.hoisted(() => ({ update: vi.fn(), single: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ update: api.update }) },
}));
afterEach(() => {
  cleanup();
  act(() => setLanguage("es"));
  vi.clearAllMocks();
});
function setup(error: unknown = null) {
  const c = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false }, mutations: { retry: false } },
  });
  c.setQueryData(["profile-introduction", "viewer"], {
    looking_for: ["Hacer planes"],
    interest_tags: [],
    availability: [],
  });
  vi.spyOn(c, "invalidateQueries").mockResolvedValue();
  api.update.mockReturnValue({ eq: () => ({ select: () => ({ single: api.single }) }) });
  api.single.mockResolvedValue({ error });
  render(
    <QueryClientProvider client={c}>
      <ProfileIntroduction userId="viewer" />
    </QueryClientProvider>,
  );
}
it("saves explicitly chosen presentation fields and supports withdrawing them", async () => {
  setup();
  fireEvent.click(screen.getByLabelText("Fotografía"));
  fireEvent.click(screen.getByLabelText("Horario flexible"));
  fireEvent.click(screen.getByRole("button", { name: "Guardar presentación" }));
  await waitFor(() =>
    expect(api.update).toHaveBeenCalledWith({
      looking_for: ["Hacer planes"],
      interest_tags: ["Fotografía"],
      availability: ["Horario flexible"],
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Vaciar selección" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Vaciar selección" }));
  fireEvent.click(screen.getByRole("button", { name: "Guardar presentación" }));
  await waitFor(() =>
    expect(api.update).toHaveBeenLastCalledWith({
      looking_for: [],
      interest_tags: [],
      availability: [],
    }),
  );
});
it("keeps selections on a failed save and reports the failure", async () => {
  setup(new Error("offline"));
  fireEvent.click(screen.getByLabelText("Fotografía"));
  fireEvent.click(screen.getByRole("button", { name: "Guardar presentación" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha guardado");
  expect(screen.getByLabelText("Fotografía")).toBeChecked();
});
it("opens a short member presentation with an honest empty state", () => {
  render(
    <MemberIntroduction
      profile={{ display_name: "Ana", looking_for: [], interest_tags: [], availability: [] }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ver presentación de Ana" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Aún no ha añadido su presentación.");
});

it("saves canonical profile values when English labels are selected", async () => {
  act(() => setLanguage("en"));
  setup();
  fireEvent.click(screen.getByLabelText("Photography"));
  fireEvent.click(screen.getByRole("button", { name: "Save introduction" }));
  await waitFor(() =>
    expect(api.update).toHaveBeenCalledWith({
      looking_for: ["Hacer planes"],
      interest_tags: ["Fotografía"],
      availability: [],
    }),
  );
});

it("shows limits that match each field's available choices", () => {
  setup();
  expect(screen.getByRole("group", { name: "Qué busco (hasta 6)" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Mis intereses (hasta 8)" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Disponibilidad (hasta 7)" })).toBeInTheDocument();
});
