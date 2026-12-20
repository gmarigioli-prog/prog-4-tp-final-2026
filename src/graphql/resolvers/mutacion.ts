import { GraphQLError } from "graphql";
import { z } from "zod";
import type { MutationResolvers } from "../tipos-generados";
import type { Contexto } from "../contexto";
import type { PedidoConItems } from "../../tipos";
import * as pedidos from "../../services/pedidos.service";
import { destruirSesion } from "../../middleware/sesion";
import { resolverLogin } from "./usuario";
import { resolverCrearResena } from "./resena";

const itemPedidoSchema = z.object({
  productoId: z.preprocess(
    (valor) =>
      typeof valor === "string" && valor.trim() !== ""
        ? Number(valor)
        : valor,
    z.number().int().min(1),
  ),
  cantidad: z.number().int().min(1).max(50),
});

const crearPedidoSchema = z.object({
  mesa: z.string().regex(/^(?:[1-9]|1\d|20)$/),
  cliente: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} '-]{0,49}$/u),
  items: z.array(itemPedidoSchema).min(1).max(20),
});

function validarEntrada<T>(schema: z.ZodType<T>, entrada: unknown): T {
  const resultado = schema.safeParse(entrada);
  if (!resultado.success) {
    throw new GraphQLError(
      resultado.error.issues.map((incidencia) => incidencia.message).join("; "),
      { extensions: { code: "BAD_USER_INPUT" } },
    );
  }
  return resultado.data;
}

type PadreMutacion = Record<PropertyKey, never>;

export async function resolverCrearPedido(
  _padre: PadreMutacion,
  entrada: unknown,
  _contexto: Contexto,
): Promise<PedidoConItems> {
  const datos = validarEntrada(crearPedidoSchema, entrada);
  const pedido = await pedidos.crear(datos);
  if (!pedido) {
    throw new GraphQLError("No se pudo crear el pedido.", {
      extensions: { code: "INTERNAL_SERVER_ERROR" },
    });
  }
  return pedido;
}

export function resolverLogout(
  _padre: PadreMutacion,
  _args: Record<PropertyKey, never>,
  contexto: Contexto,
): string {
  destruirSesion(contexto.solicitud);
  contexto.respuesta?.clearCookie("sid", { path: "/" });
  contexto.respuesta?.clearCookie("csrf", {
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return "Sesión cerrada.";
}

export const mutacionResolvers: MutationResolvers = {
  crearPedido: resolverCrearPedido,
  crearResena: resolverCrearResena,
  login: resolverLogin,
  logout: resolverLogout,
};
