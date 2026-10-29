import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { InterestSearch } from "./InterestSearch";
import type { Interest } from "@/lib/queries";
vi.mock("@/components/GroupCreator", () => ({ GroupCreator: () => <p>Creado por Ana</p> }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    params,
    ...props
  }: {
    children: ReactNode;
    params: { interestId: string };
  }) => (
    <a {...props} href={`/intereses/${params.interestId}`}>
      {children}
    </a>
  ),
}));
afterEach(cleanup);
const interests = [
  {
    id: "photo",
    name: "Fotografía",
    description: "Paseos con cámara",
    category: "Arte",
    emoji: "📷",
  },
  {
    id: "chess",
    name: "Ajedrez",
    description: "Partidas y torneos",
    category: "Juegos",
    emoji: "♟️",
  },
  {
    id: "hike",
    name: "Senderismo",
    description: "Paseos por la montaña",
    category: "Deporte",
    emoji: "🥾",
  },
] as Interest[];
function setup() {
  render(
    <InterestSearch
      userId="viewer"
      interests={interests}
      reactions={[
        { interest_id: "photo", reaction: "pass" },
        { interest_id: "chess", reaction: "like" },
      ]}
      groups={[{ id: "g1", interest_id: "chess" }]}
      counts={{ photo: 1 }}
      members={{ g1: 4 }}
    >
      <p>Baraja de tarjetas</p>
    </InterestSearch>,
  );
}
it("finds an already passed interest without accents and links directly to its topic", () => {
  setup();
  expect(screen.getByText("Baraja de tarjetas")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "FOTOGRAFIA" } });
  expect(screen.getByRole("status")).toHaveTextContent("1 tema encontrado");
  expect(screen.getByRole("link", { name: "Ver tema Fotografía" })).toHaveAttribute(
    "href",
    "/intereses/photo",
  );
  expect(screen.getByText("Lo pasaste anteriormente")).toBeInTheDocument();
  expect(screen.queryByText("Baraja de tarjetas")).not.toBeInTheDocument();
});
it("combines filters, handles no results and clears without altering reactions", () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Ver lista de temas" }));
  fireEvent.change(screen.getByLabelText("Estado del grupo"), { target: { value: "active" } });
  fireEvent.change(screen.getByLabelText("Mi selección"), { target: { value: "like" } });
  expect(screen.getByRole("link", { name: "Ver tema Ajedrez" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "Arte" } });
  expect(screen.getByText("No hay temas con esos filtros")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mostrar todos los temas" }));
  expect(screen.getByRole("status")).toHaveTextContent("3 temas encontrados");
  fireEvent.click(screen.getByRole("button", { name: "Volver a tarjetas" }));
  expect(screen.getByText("Baraja de tarjetas")).toBeInTheDocument();
});
it("searches descriptions and filters unseen topics", () => {
  setup();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "paseos" } });
  expect(screen.getByRole("status")).toHaveTextContent("2 temas encontrados");
  fireEvent.change(screen.getByLabelText("Mi selección"), { target: { value: "unseen" } });
  expect(screen.getByRole("link", { name: "Ver tema Senderismo" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("1 tema encontrado");
});
it("labels empty groups inactive and excludes them from the active filter", () => {
  render(
    <InterestSearch
      userId="viewer"
      interests={interests}
      reactions={[]}
      groups={[{ id: "empty", interest_id: "chess", is_active: false }]}
      counts={{}}
      members={{ empty: 0 }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ver lista de temas" }));
  expect(screen.getByText("Grupo inactivo · Sin miembros")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Estado del grupo"), { target: { value: "active" } });
  expect(screen.getByText("No hay temas con esos filtros")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Estado del grupo"), { target: { value: "inactive" } });
  expect(screen.getByRole("status")).toHaveTextContent("1 tema encontrado");
  expect(screen.getByRole("link", { name: "Ver tema Ajedrez" })).toBeInTheDocument();
});
