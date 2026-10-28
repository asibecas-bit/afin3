import { GroupCreator } from "@/components/GroupCreator";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Interest } from "@/lib/queries";
import { progressLabel } from "@/lib/groups";

type Props = {
  userId: string;
  interests: Interest[];
  reactions: { interest_id: string; reaction: string }[];
  groups: { id: string; interest_id: string }[];
  counts: Record<string, number>;
  members: Record<string, number>;
  children?: React.ReactNode;
};
export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();
}
export function InterestSearch({
  userId,
  interests,
  reactions,
  groups,
  counts,
  members,
  children,
}: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("all");
  const [reaction, setReaction] = useState("all");
  const [list, setList] = useState(false);
  const [limit, setLimit] = useState(24);
  const categories = useMemo(
    () => [...new Set(interests.map((i) => i.category))].sort((a, b) => a.localeCompare(b, "es")),
    [interests],
  );
  const byInterest = useMemo(() => new Map(groups.map((g) => [g.interest_id, g])), [groups]);
  const reacted = useMemo(
    () => new Map(reactions.map((r) => [r.interest_id, r.reaction])),
    [reactions],
  );
  const filtered = useMemo(() => {
    const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
    return interests.filter((i) => {
      const text = normalizeSearch(`${i.name} ${i.description} ${i.category}`);
      return (
        terms.every((t) => text.includes(t)) &&
        (!category || i.category === category) &&
        (status === "all" || byInterest.has(i.id) === (status === "active")) &&
        (reaction === "all" ||
          (reaction === "unseen" ? !reacted.has(i.id) : reacted.get(i.id) === reaction))
      );
    });
  }, [interests, query, category, status, reaction, byInterest, reacted]);
  const hasFilters = !!query.trim() || !!category || status !== "all" || reaction !== "all";
  const showList = list || hasFilters;
  const change = () => setLimit(24);
  function clear() {
    setQuery("");
    setCategory("");
    setStatus("all");
    setReaction("all");
    setLimit(24);
  }
  return (
    <>
      <section aria-label="Buscar y filtrar temas" className="sticker mb-6 p-4 sm:p-5">
        <h2 className="font-bold text-xl">Encuentra tu tema</h2>
        <label htmlFor="topic-search" className="mt-3 block text-sm font-semibold">
          Buscar por nombre, descripción o categoría
        </label>
        <div className="relative mt-2">
          <Search aria-hidden className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="topic-search"
            type="search"
            placeholder="Por ejemplo: fotografía, ajedrez…"
            className="pl-9"
            value={query}
            maxLength={160}
            onChange={(e) => {
              setQuery(e.target.value);
              change();
            }}
          />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm font-semibold">
            Categoría
            <select
              className="min-w-0 rounded-xl border bg-background p-2 font-normal"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                change();
              }}
            >
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Estado del grupo
            <select
              className="min-w-0 rounded-xl border bg-background p-2 font-normal"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                change();
              }}
            >
              <option value="all">Todos los estados</option>
              <option value="active">Grupo activo</option>
              <option value="forming">En formación</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Mi selección
            <select
              className="min-w-0 rounded-xl border bg-background p-2 font-normal"
              value={reaction}
              onChange={(e) => {
                setReaction(e.target.value);
                change();
              }}
            >
              <option value="all">Todos los temas</option>
              <option value="unseen">Sin ver</option>
              <option value="like">Me interesan</option>
              <option value="pass">Pasados</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant={showList ? "default" : "outline"}
            size="sm"
            onClick={() => setList(true)}
            aria-pressed={showList}
          >
            Ver lista de temas
          </Button>
          <Button
            variant={!showList ? "default" : "outline"}
            size="sm"
            onClick={() => {
              clear();
              setList(false);
            }}
            aria-pressed={!showList}
          >
            Volver a tarjetas
          </Button>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clear();
                setList(true);
              }}
            >
              Limpiar filtros
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Busca también entre los temas que ya viste. Abre uno para consultar sus detalles y decidir
          si te interesa.
        </p>
      </section>
      {showList ? (
        <section aria-label="Resultados de temas">
          <p role="status" className="mb-4 text-sm font-semibold">
            {filtered.length} {filtered.length === 1 ? "tema encontrado" : "temas encontrados"}
          </p>
          {filtered.length === 0 ? (
            <div className="sticker p-6">
              <h3 className="font-bold">No hay temas con esos filtros</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Prueba otra palabra o amplía la selección. También puedes crear tu propio grupo
                desde el botón de arriba.
              </p>
              <Button
                className="mt-4"
                variant="outline"
                onClick={() => {
                  clear();
                  setList(true);
                }}
              >
                Mostrar todos los temas
              </Button>
            </div>
          ) : (
            <>
              <ul className="grid gap-4 sm:grid-cols-2">
                {filtered.slice(0, limit).map((i) => {
                  const group = byInterest.get(i.id);
                  return (
                    <li key={i.id} className="sticker flex min-w-0 flex-col p-5">
                      <p className="text-xs font-bold uppercase text-muted-foreground">
                        {i.category}
                      </p>
                      <h3 className="mt-2 break-words text-xl font-bold">
                        <span aria-hidden>{i.emoji} </span>
                        {i.name}
                      </h3>
                      {group && <GroupCreator groupId={group.id} userId={userId} />}
                      <p className="mt-2 break-words text-sm text-muted-foreground">
                        {i.description}
                      </p>
                      <p className="mt-4 text-sm font-semibold">
                        {group
                          ? `Grupo activo · ${members[group.id] ?? 0} miembros`
                          : `En formación · ${progressLabel(counts[i.id] ?? 0)}`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {reacted.get(i.id) === "like"
                          ? "✓ Te interesa"
                          : reacted.get(i.id) === "pass"
                            ? "Lo pasaste anteriormente"
                            : "Aún sin decidir"}
                      </p>
                      <Button asChild variant="outline" className="mt-4 w-fit">
                        <Link
                          to="/intereses/$interestId"
                          params={{ interestId: i.id }}
                          aria-label={`Ver tema ${i.name}`}
                        >
                          Ver tema
                        </Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {limit < filtered.length && (
                <Button variant="outline" className="mt-5" onClick={() => setLimit((n) => n + 24)}>
                  Mostrar más temas ({filtered.length - limit} restantes)
                </Button>
              )}
            </>
          )}
        </section>
      ) : (
        children
      )}
    </>
  );
}
