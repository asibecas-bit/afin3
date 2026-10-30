export const profileOptions = {
  looking_for: [
    "Conocer gente",
    "Hacer planes",
    "Compartir aficiones",
    "Aprender en compañía",
    "Practicar deporte",
    "Conversar",
  ],
  interest_tags: [
    "Fotografía",
    "Ajedrez",
    "Lectura",
    "Cine y series",
    "Música",
    "Senderismo",
    "Deporte",
    "Cocina",
    "Viajes",
    "Arte",
    "Tecnología",
    "Videojuegos",
    "Juegos de mesa",
    "Idiomas",
    "Baile",
    "Naturaleza",
    "Manualidades",
    "Voluntariado",
  ],
  availability: [
    "Entre semana · mañanas",
    "Entre semana · tardes",
    "Entre semana · noches",
    "Fines de semana · mañanas",
    "Fines de semana · tardes",
    "Fines de semana · noches",
    "Horario flexible",
  ],
} as const;
export type Introduction = {
  looking_for: string[];
  interest_tags: string[];
  availability: string[];
};
export const emptyIntroduction: Introduction = {
  looking_for: [],
  interest_tags: [],
  availability: [],
};
export const profileLabels = {
  looking_for: "Qué busco",
  interest_tags: "Mis intereses",
  availability: "Disponibilidad",
} as const;
