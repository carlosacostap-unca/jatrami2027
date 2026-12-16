import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "JATRAMI 2027 | XVIII Jornadas Argentinas de Tratamiento de Minerales",
  description:
    "Del 13 al 15 de octubre de 2027 en San Fernando del Valle de Catamarca. Consultá las áreas temáticas, las fechas y cómo presentar tu resumen.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
