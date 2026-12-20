import type { QueryResolvers } from "../tipos-generados";
import * as catalogo from "../../services/catalogo.service";
import * as pedidos from "../../services/pedidos.service";
import * as comentarios from "../../services/comentarios.service";
import { GraphQLError } from "graphql";
import type { Contexto } from "../contexto";
import type { ProductoConPrecio, UsuarioSesion } from "../../tipos";
import type {
  QueryProductoArgs,
  QueryProductosArgs,
} from "../tipos-generados";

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

const resolverPedidos: NonNullable<QueryResolvers["pedidos"]> = (
  _padre,
  { mesa },
) => pedidos.listar(mesa ?? undefined);

const resolverPedido: NonNullable<QueryResolvers["pedido"]> = (
  _padre,
  { id },
) => pedidos.obtenerConItems(id);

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
