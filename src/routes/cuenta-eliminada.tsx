import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/cuenta-eliminada")({
  head: () => ({
    meta: [{ title: "Cuenta eliminada — afín" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-4 py-12">
      <h1 className="text-3xl font-extrabold">Después de eliminar tu cuenta</h1>
      <p className="mt-4 text-muted-foreground">
        Cuando el servicio confirma el borrado, se retiran tu cuenta y los datos descritos en la
        confirmación. Las copias necesarias para revisar denuncias o reclamaciones pueden
        conservarse con acceso restringido.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        Esta página informativa, por sí sola, no verifica el estado de una cuenta.
      </p>
      <Button asChild className="mt-6 w-fit">
        <Link to="/">Volver a la portada</Link>
      </Button>
    </main>
  ),
});
