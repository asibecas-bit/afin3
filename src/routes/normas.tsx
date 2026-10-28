import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";
export const Route = createFileRoute("/normas")({
  head: () => ({ meta: [{ title: "Normas de convivencia — afín" }] }),
  component: RulesPage,
});
export function RulesPage() {
  return (
    <LegalLayout title="Normas de convivencia">
      <p>
        afín sirve para conocer personas con intereses comunes y organizar planes. Estas son las
        reglas de convivencia para grupos, mensajes, actividades, encuestas y perfiles.
      </p>
      <LegalSection title="Respeta a las personas">
        <p>
          No se permiten acoso, amenazas, insultos reiterados, discriminación, odio, contenido
          sexual no solicitado ni comportamientos que intimiden a otros miembros. Respeta un «no» y
          no insistas si alguien no quiere participar.
        </p>
      </LegalSection>
      <LegalSection title="Cuida la privacidad">
        <p>
          No publiques datos de contacto, imágenes privadas ni información personal de otra persona
          sin su permiso. Evita compartir direcciones particulares, documentos o información
          sensible. No suplantes identidades ni te hagas pasar por un administrador.
        </p>
        <p>
          La presentación breve utiliza opciones sin campos de contacto. Lo que escribas en mensajes
          o descripciones sí puede ser leído por sus destinatarios.
        </p>
      </LegalSection>
      <LegalSection title="Grupos y contenido adecuados">
        <p>
          Elige un título y una descripción honestos y relacionados con la actividad. No uses afín
          para estafas, spam, publicidad invasiva, venta de datos, contenido ilegal o instrucciones
          para causar daño. Respeta los derechos de autor.
        </p>
        <p>
          Si creas un grupo, explica qué propones y cuida su convivencia. No uses las encuestas para
          señalar o humillar a una persona. Una encuesta no crea ni confirma automáticamente una
          actividad.
        </p>
      </LegalSection>
      <LegalSection title="Planes con cuidado">
        <p>
          Describe con claridad el lugar, fecha, coste si lo hubiera y condiciones del plan. Acordad
          los detalles antes de asistir. Para los primeros encuentros, prioriza lugares públicos y
          comparte solo la información necesaria.
        </p>
        <p>
          Los planes los proponen los miembros; el nombre de un grupo o el hecho de aparecer en afín
          no supone una verificación de su organizador.
        </p>
      </LegalSection>
      <LegalSection title="Bloquea o denuncia">
        <p>
          Usa el menú «…» de una persona o mensaje para bloquear o denunciar. Bloquear oculta su
          contenido para ti y no la expulsa del grupo. Al denunciar, elige un motivo y aporta
          contexto veraz. No utilices las denuncias como forma de represalia.
        </p>
        <p>
          En{" "}
          <Link className="underline" to="/seguridad">
            Bloqueos y denuncias
          </Link>{" "}
          puedes desbloquear personas y consultar el estado de tus casos. Ante un peligro inmediato,
          utiliza los servicios de emergencia correspondientes; una denuncia dentro de afín no
          sustituye ese canal.
        </p>
      </LegalSection>
      <LegalSection title="Qué puede hacer moderación">
        <p>
          Los creadores revisan los casos de sus grupos según sus permisos. El administrador general
          puede revisar denuncias de todos los grupos. Las medidas disponibles incluyen retirar
          mensajes, expulsar de un grupo y levantar esa restricción. El creador puede eliminar su
          propio grupo y el administrador general puede eliminar cualquier grupo inadecuado.
        </p>
        <p>
          Las acciones quedan registradas. Las denuncias contra el creador de un grupo se reservan a
          moderación general. Para pedir revisión de una medida, el canal de contacto del
          responsable debe completarse antes de la apertura pública.
        </p>
      </LegalSection>
      <LegalSection title="Cuenta y salida de afín">
        <p>
          Puedes salir de un grupo o{" "}
          <Link className="underline" to="/cuenta">
            eliminar tu cuenta
          </Link>
          . Antes del borrado se explican los datos y grupos afectados y se pide confirmación.
          Consulta también el{" "}
          <Link className="underline" to="/privacidad">
            borrador de privacidad
          </Link>
          .
        </p>
        <p className="text-sm text-muted-foreground">
          Estas normas de convivencia están preparadas para la beta. Quedan pendientes la
          identificación y el contacto del responsable, la política de edad de acceso y las
          condiciones completas del servicio antes de abrirlo al público.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
