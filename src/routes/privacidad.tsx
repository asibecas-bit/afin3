import { t, useLanguage } from "@/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";
export const Route = createFileRoute("/privacidad")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Privacidad — afin3");
        },
      },
    ],
  }),
  component: PrivacyPage,
});
export function PrivacyPage() {
  useLanguage();
  return (
    <LegalLayout title={t("Privacidad en afin3")}>
      <div role="note" className="rounded-2xl border-2 border-ink bg-accent/30 p-5">
        <p className="font-bold">
          {t("Borrador pendiente de completar antes de abrir afin3 al público")}
        </p>
        <p className="mt-2">
          {t(
            "Quedan pendientes la identificación legal del responsable y la revisión de la dirección exigible, los plazos de conservación y las condiciones de los proveedores. Este texto todavía no es la política definitiva.",
          )}
        </p>
      </div>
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
      <LegalSection title={t("Quién se hace responsable")}>
        <dl className="space-y-2">
          <div>
            <dt className="font-semibold">{t("Responsable legal")}</dt>
            <dd>{t("Pendiente de facilitar.")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("Dirección de contacto")}</dt>
            <dd>{t("Pendiente de facilitar.")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("Correo de privacidad y derechos")}</dt>
            <dd>
              <a className="underline" href="mailto:afin3@afin3.com">
                afin3@afin3.com
              </a>
            </dd>
          </div>
        </dl>
      </LegalSection>
      <LegalSection title={t("Qué datos utilizamos y para qué")}>
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <strong>{t("Cuenta:")}</strong>
            {t(
              " correo, nombre de perfil y datos de autenticación para registrarte, identificarte y recuperar el acceso. La contraseña la gestiona Supabase Auth y no se muestra en los grupos.",
            )}
          </li>
          <li>
            <strong>{t("Foto opcional:")}</strong>
            {t(
              " puedes subir, cambiar o quitar una foto desde Mi cuenta. Se muestra junto a tu nombre a quienes comparten grupo contigo. Se almacena de forma privada y se retira al eliminar tu cuenta.",
            )}
          </li>
          <li>
            <strong>{t("Intereses y grupos:")}</strong>
            {t(
              " tus selecciones, pertenencia y grupos creados permiten encontrar coincidencias, aplicar los límites del plan y organizar la comunidad. Los temas del catálogo forman un grupo al coincidir tres personas; los grupos personalizados se crean directamente. Puedes cambiar tus intereses o salir.",
            )}
          </li>
          <li>
            <strong>{t("Presentación y ubicación opcionales:")}</strong>
            {t(
              " qué buscas, intereses que decides mostrar, disponibilidad y municipio/región/país. No pedimos GPS. La ubicación de un grupo que tú publiques es diferente de tu preferencia privada.",
            )}
          </li>
          <li>
            <strong>{t("Participación:")}</strong>
            {t(
              " mensajes, propuestas, encuestas y votos, para comunicarte y decidir planes. Las notificaciones de esta versión se muestran dentro de afin3.",
            )}
          </li>
          <li>
            <strong>{t("Seguridad:")}</strong>
            {t(
              " bloqueos, denuncias, copias de contenido denunciado y acciones de moderación para gestionar incidencias. El alojamiento y la autenticación pueden generar registros técnicos de funcionamiento y seguridad.",
            )}
          </li>
        </ul>
        <p>
          {t(
            "No se solicitan datos bancarios ni se han activado cobros de Pro o Premium en esta versión.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Qué pueden ver otras personas")}>
        <ul className="list-disc space-y-3 pl-5">
          <li>
            {t(
              "Los usuarios con sesión pueden explorar los temas y grupos públicos, su descripción, ubicación publicada y el nombre de su creador, incluso antes de unirse. Los grupos privados solo son visibles para sus miembros y su administrador; para entrar se necesita una invitación válida.",
            )}
          </li>
          <li>
            {t(
              "Quienes comparten grupo contigo pueden ver tu nombre y tu presentación opcional. Tu correo no se añade a esa presentación.",
            )}
          </li>
          <li>
            {t(
              "Las conversaciones, actividades y encuestas requieren ser miembro. Las encuestas muestran recuentos y tu propio voto, sin publicar quién votó cada opción.",
            )}
          </li>
          <li>
            {t(
              "Las selecciones individuales de temas y las preferencias de ubicación no son un listado público. Aun así, participar en un grupo puede revelar una afición a tus compañeros.",
            )}
          </li>
          <li>
            {t(
              "El administrador de afin3 puede consultar los usuarios registrados y las fichas de todos los grupos, incluidos los privados. Este acceso administrativo no permite leer sus chats sin pertenecer al grupo.",
            )}
          </li>
          <li>
            {t(
              "Moderación puede revisar las denuncias y sus copias de contenido según sus permisos. La identidad del denunciante no se muestra en el panel de moderación.",
            )}
          </li>
        </ul>
        <p>
          {t(
            "Evita escribir teléfonos, direcciones particulares u otros datos sensibles en mensajes o descripciones que compartas.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Base del tratamiento: propuesta para revisión")}>
        <p>
          {t(
            "La propuesta es utilizar la ejecución del servicio solicitado para cuenta, grupos y comunicaciones; la elección voluntaria de funciones opcionales para presentación y ubicación; y el interés legítimo de mantener la comunidad segura para gestionar abusos y reclamaciones. El responsable debe validar y documentar estas bases y, cuando proceda, el consentimiento específico y su retirada antes de la apertura pública.",
          )}
        </p>
        <p>
          {t(
            "Vaciar y guardar la presentación o borrar las preferencias de ubicación permite retirar esos datos de la app. No se ha añadido una finalidad publicitaria o de venta de datos.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Proveedores y comunicaciones")}>
        <p>
          {t(
            "La app utiliza Supabase para autenticación y base de datos, y Sites para publicar la web, sobre infraestructura de alojamiento que incluye Cloudflare. Los correos de acceso se gestionan con la configuración de envío del proyecto; falta identificar aquí el proveedor concreto y sus condiciones.",
          )}
        </p>
        <p>
          {t(
            "El navegador carga fuentes desde Google Fonts. Si se habilita el acceso con Google y lo eliges, también interviene ese proveedor de identidad.",
          )}
        </p>
        <p>
          {t(
            "Antes de abrir al público deben confirmarse los contratos, subencargados, ubicaciones y garantías de posibles transferencias internacionales. La ubicación europea de la base de datos, por sí sola, no permite afirmar que todos los proveedores tratan los datos exclusivamente en la UE.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Conservación y eliminación")}>
        <p>
          {t(
            "Los datos de uso permanecen mientras mantengas la cuenta o hasta que los retires mediante las opciones disponibles. Salir de un grupo no borra por sí solo tus mensajes anteriores.",
          )}
        </p>
        <p>
          {t("En")}{" "}
          <Link className="underline" to="/cuenta">
            {t("Mi cuenta")}
          </Link>{" "}
          {t(
            "puedes solicitar la eliminación definitiva de la cuenta desde la app. El borrado retira perfil, preferencias, selecciones, membresías, votos, bloqueos y notificaciones, además de tus mensajes, propuestas y encuestas. Los grupos creados por ti se eliminan con su contenido para todos sus miembros. Se revocan las sesiones renovables y se cierra la sesión en el dispositivo utilizado.",
          )}
        </p>
        <p>
          {t(
            "Las copias de denuncias y registros necesarios para moderación o reclamaciones pueden mantenerse con acceso restringido, sin el vínculo activo a tu cuenta. Queda pendiente fijar su plazo máximo y procedimiento de revisión. Los identificadores técnicos de solicitudes de grupos se conservan sin perfil ni contacto para impedir que un reintento antiguo vuelva a crear un grupo borrado.",
          )}
        </p>
        <p>
          {t(
            "Los registros y copias de los proveedores tienen sus propios ciclos de conservación, todavía pendientes de concretar aquí. El borrado no elimina copias que hayan guardado otras personas.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Almacenamiento en el dispositivo")}>
        <p>
          {t(
            "La preferencia de idioma se guarda en este navegador y puedes cambiarla en cualquier momento.",
          )}
        </p>
        <p>
          {t(
            "La sesión utiliza almacenamiento del navegador para mantener el acceso. No se ha incorporado a esta versión un sistema de publicidad o analítica de terceros. La plataforma de alojamiento puede emplear mecanismos propios de acceso y seguridad. Falta completar el inventario de cookies y almacenamiento antes de publicar una versión definitiva de esta información.",
          )}
        </p>
      </LegalSection>
      <LegalSection title={t("Tus derechos")}>
        <p>
          {t(
            "Puedes solicitar acceso, rectificación, supresión, oposición, limitación y portabilidad cuando correspondan, y retirar un consentimiento sin afectar al tratamiento previo. Escribe al correo de privacidad y soporte indicado en esta página. La identificación legal del responsable sigue pendiente.",
          )}
        </p>
        <p>
          {t("Puedes consultar información y presentar una reclamación ante la")}{" "}
          <a className="underline" href="https://www.aepd.es/" target="_blank" rel="noreferrer">
            {t("Agencia Española de Protección de Datos")}
          </a>
          .
        </p>
        <p className="text-xs text-muted-foreground">
          {t("Referencia para la revisión del borrador:")}{" "}
          <a
            className="underline"
            href="https://www.aepd.es/derechos-y-deberes/conoce-tus-derechos/derecho-de-informacion"
            target="_blank"
            rel="noreferrer"
          >
            {t("derecho de información de la AEPD")}
          </a>
          {t(
            ". La identidad del responsable, bases, plazos y garantías deben completarse para el caso real de afin3.",
          )}
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
