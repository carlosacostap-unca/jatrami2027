export const etiquetas = {
  investigador: "Investigador",
  evaluador: "Evaluador",
  administrador: "Administrador",
};
export type Rol = keyof typeof etiquetas;
export const roles = Object.keys(etiquetas) as Rol[];
export type Cuenta = { id: string; nombre: string; email: string; roles: Rol[]; version: number; verificada: boolean };
export type Perfil = { institucion: string; pais: string; orcid: string };
