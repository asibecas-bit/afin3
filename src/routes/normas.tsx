import { t, useLanguage } from "@/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";
export const Route = createFileRoute("/normas")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Normas de convivencia — afin3");
        },
      },
    ],
  }),
  component: RulesPage,
});
export function RulesPage() {
  useLanguage();
  return (
    <LegalLayout title={t("Normas de convivencia")}>
      <p>
        {t(
          "afin3 sirve para conocer personas con intereses comunes y organizar planes. Estas son las reglas de convivencia para grupos, mensajes, actividades, encuestas y perfiles.",
        )}
      </p>
      <LegalSection title={t("Contacto público")}>
        <p>{t("Equipo afin3")}</p>
        <p>
          <a className="underline" href="mailto:afin3@afin3.com">
            afin3@afin3.com
          </a>
        </p>
      </LegalSection>
      <LegalSection title={t("Edad mínima: 18 años")}>
        <p>
          {t(
            "El acceso y la participación en afin3 están reservados a personas de 18 años o más. No se permite crear una cuenta ni participar siendo menor de edad.",
          )}
        </p>
        <p>
          {t(
            "En el registro se solicita una declaración de mayoría de edad. Esta declaración no verifica por sí sola la edad real de la persona. Si detectas una cuenta de un menor, comunícalo al equipo de soporte para su revisión.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Respeta a las personas")}>
        <p>
          {t(
            "No se permiten acoso, amenazas, insultos reiterados, discriminación, odio, contenido sexual no solicitado ni comportamientos que intimiden a otros miembros. Respeta un «no» y no insistas si alguien no quiere participar.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Cuida la privacidad")}>
        <p>
          {t(
            "No publiques datos de contacto, imágenes privadas ni información personal de otra persona sin su permiso. Evita compartir direcciones particulares, documentos o información sensible. No suplantes identidades ni te hagas pasar por un administrador.",
          )}
        </p>
        <p>
          {t(
            "La presentación breve utiliza opciones sin campos de contacto. Lo que escribas en mensajes o descripciones sí puede ser leído por sus destinatarios.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Grupos y contenido adecuados")}>
        <p>
          {t(
            "Elige un título y una descripción honestos y relacionados con la actividad. No uses afin3 para estafas, spam, publicidad invasiva, venta de datos, contenido ilegal o instrucciones para causar daño. Respeta los derechos de autor.",
          )}
        </p>
        <p>
          {t(
            "Si creas un grupo, explica qué propones y cuida su convivencia. No uses las encuestas para señalar o humillar a una persona. Una encuesta no crea ni confirma automáticamente una actividad.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Planes con cuidado")}>
        <p>
          {t(
            "Describe con claridad el lugar, fecha, coste si lo hubiera y condiciones del plan. Acordad los detalles antes de asistir. Para los primeros encuentros, prioriza lugares públicos y comparte solo la información necesaria.",
          )}
        </p>
        <p>
          {t(
            "Los planes los proponen los miembros; el nombre de un grupo o el hecho de aparecer en afin3 no supone una verificación de su organizador.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Bloquea o denuncia")}>
        <p>
          {t(
            "Usa el menú «…» de una persona o mensaje para bloquear o denunciar. Bloquear oculta su contenido para ti y no la expulsa del grupo. Al denunciar, elige un motivo y aporta contexto veraz. No utilices las denuncias como forma de represalia.",
          )}
        </p>
        <p>
          {t("En")}{" "}
          <Link className="underline" to="/seguridad">
            {t("Bloqueos y denuncias")}
          </Link>{" "}
          {t(
            "puedes desbloquear personas y consultar el estado de tus casos. Ante un peligro inmediato, utiliza los servicios de emergencia correspondientes; una denuncia dentro de afin3 no sustituye ese canal.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Qué puede hacer moderación")}>
        <p>
          {t(
            "Los creadores revisan los casos de sus grupos según sus permisos. El administrador general puede revisar denuncias de todos los grupos. Las medidas disponibles incluyen retirar mensajes, expulsar de un grupo y levantar esa restricción. El creador puede eliminar su propio grupo y el administrador general puede eliminar cualquier grupo inadecuado.",
          )}
        </p>
        <p>
          {t(
            "Las acciones quedan registradas. Las denuncias contra el creador de un grupo se reservan a moderación general. Para pedir revisión de una medida, escribe al correo de contacto indicado en esta página.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Cuenta y salida de afin3")}>
        <p>
          {t("Puedes salir de un grupo o")}{" "}
          <Link className="underline" to="/cuenta">
            {t("eliminar tu cuenta")}
          </Link>
          {t(
            ". Antes del borrado se explican los datos y grupos afectados y se pide confirmación. Consulta también el",
          )}{" "}
          <Link className="underline" to="/privacidad">
            {t("borrador de privacidad")}
          </Link>
          .
        </p>
        <p className="text-sm text-muted-foreground">
          {t(
            "Estas normas de convivencia son una versión de trabajo. Quedan pendientes la identificación legal del responsable y las condiciones completas del servicio.",
          )}
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
