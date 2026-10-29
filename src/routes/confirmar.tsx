import { createFileRoute, Link } from "@tanstack/react-router";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { Logo } from "@/components/Logo";
import { t, useLanguage } from "@/i18n";
export const Route = createFileRoute("/confirmar")({
  ssr: false,
  head: () => ({
    meta: [{ title: t("Confirma tu correo — afin3") }, { name: "robots", content: "noindex" }],
  }),
  component: ConfirmationPage,
});
function ConfirmationPage() {
  useLanguage();
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-4 py-10">
      <Link to="/" className="mb-8 w-fit">
        <Logo />
      </Link>
      <section className="sticker-lg p-6 sm:p-7">
        <ConfirmEmail />
      </section>
    </div>
  );
}
