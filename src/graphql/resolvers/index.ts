import type { Resolvers } from "../tipos-generados";
import { mutacionResolvers } from "./mutacion";
import {
  pedidoConItemsResolvers,
  pedidoItemResolvers,
  pedidoResolvers,
} from "./pedido";
import { productoResolvers } from "./producto";
import { consultaResolvers } from "./consulta";
import { resenaResolvers } from "./resena";
import { usuarioResolvers } from "./usuario";

export const resolvers: Resolvers = {
  Query: consultaResolvers,
  Mutation: mutacionResolvers,
  Producto: productoResolvers,
  Pedido: pedidoResolvers,
  PedidoConItems: pedidoConItemsResolvers,
  PedidoItem: pedidoItemResolvers,
  Resena: resenaResolvers,
  Usuario: usuarioResolvers,
};
