import { GraphQLError } from "graphql";
import { z } from "zod";
import type { Contexto } from "../contexto";
import type { ResenaResolvers } from "../tipos-generados";
import type { Comentario } from "../../tipos";
import * as comentarios from "../../services/comentarios.service";
import type { MutationCrearResenaArgs } from "../tipos-generados";

const crearResenaSchema = z.object({
  autor: z.string().min(2).max(40),
  texto: z.string().min(3).max(500),
  calificacion: z.number().int().min(1).max(5),
});

export async function resolverCrearResena(
  _padre: Record<PropertyKey, never>,
  entrada: Partial<MutationCrearResenaArgs>,
  contexto: Contexto,
): Promise<Comentario> {
  if (!contexto.usuario) {
    throw new GraphQLError("Necesitás iniciar sesión.", {
      extensions: { code: "UNAUTHENTICATED" },
    });
  }
  const resultado = crearResenaSchema.safeParse(entrada);
  if (!resultado.success) {
    throw new GraphQLError(
      resultado.error.issues.map((incidencia) => incidencia.message).join("; "),
      { extensions: { code: "BAD_USER_INPUT" } },
    );
  }
  return comentarios.crear(resultado.data);
}

export const resenaResolvers: ResenaResolvers = {
  creadoEn: (resena) => resena.creado_en.toISOString(),
};
