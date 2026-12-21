import type { QueryResolvers } from "../tipos-generados";
import * as catalogo from "../../services/catalogo.service";
import * as pedidos from "../../services/pedidos.service";
import * as comentarios from "../../services/comentarios.service";
import { GraphQLError } from "graphql";
import type { Contexto } from "../contexto";
import type { ProductoConPrecio, UsuarioSesion } from "../../tipos";
import type {
  QueryProductoArgs,
  QueryPedidosArgs,
  QueryProductosArgs,
} from "../tipos-generados";
import { z } from "zod";
import { requerirPersonal } from "../seguridad";

type PadreConsulta = Record<PropertyKey, never>;

export function resolverProductos(
  _padre: PadreConsulta,
  { filtro }: Partial<QueryProductosArgs>,
  _contexto: Contexto,
): Promise<ProductoConPrecio[]> {
  return catalogo.listar({
    tipo: filtro?.tipo ?? undefined,
    variedad: filtro?.variedad ?? undefined,
    q: filtro?.texto ?? undefined,
  });
}

export function resolverProducto(
  _padre: PadreConsulta,
  { id }: QueryProductoArgs,
  _contexto: Contexto,
): Promise<ProductoConPrecio | null> {
  return catalogo.obtener(id);
}

export function resolverYo(
  _padre: PadreConsulta,
  _args: Record<PropertyKey, never>,
  contexto: Contexto,
): UsuarioSesion {
  if (!contexto.usuario) {
    throw new GraphQLError("Necesitás iniciar sesión.", {
      extensions: {
        code: "UNAUTHENTICATED",
        http: { status: 401 },
      },
    });
  }
  return contexto.usuario;
}

const resolverVariedades: NonNullable<QueryResolvers["variedades"]> = () =>
  catalogo.variedades();

const estadosActivos = ["PENDIENTE", "EN_PREPARACION", "LISTO"] as const;
const estadoActivoSchema = z.enum(estadosActivos);

function validarEstadoActivo(estado: string): (typeof estadosActivos)[number] {
  const resultado = estadoActivoSchema.safeParse(estado);
  if (!resultado.success) {
    throw new GraphQLError("El estado no pertenece a la cola activa.", {
      extensions: { code: "BAD_USER_INPUT" },
    });
  }
  return resultado.data;
}

export const resolverPedidos: NonNullable<QueryResolvers["pedidos"]> = (
  _padre,
  { estado, mesa }: Partial<QueryPedidosArgs>,
  contexto,
) => {
  requerirPersonal(contexto);
  const estadoValido = estado == null ? undefined : validarEstadoActivo(estado);
  return pedidos.listarCola(estadoValido, mesa ?? undefined);
};

const resolverPedido: NonNullable<QueryResolvers["pedido"]> = async (
  _padre,
  { id },
): Promise<Awaited<ReturnType<typeof pedidos.obtenerConItems>>> => {
  const pedido = await pedidos.obtenerConItems(id);
  if (!pedido) {
    throw new GraphQLError("No se encontró el pedido.", {
      extensions: { code: "NOT_FOUND" },
    });
  }
  return pedido;
};

const resolverResenas: NonNullable<QueryResolvers["resenas"]> = () =>
  comentarios.listar();

export const consultaResolvers: QueryResolvers = {
  productos: resolverProductos,
  producto: resolverProducto,
  variedades: resolverVariedades,
  pedidos: resolverPedidos,
  pedido: resolverPedido,
  resenas: resolverResenas,
  yo: resolverYo,
};
