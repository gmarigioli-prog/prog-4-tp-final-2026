import { GraphQLError } from "graphql";
import type {
  PedidoResolvers,
  PedidoConItemsResolvers,
  PedidoItemResolvers,
} from "../tipos-generados";

export const pedidoResolvers: PedidoResolvers = {
  creadoEn: (pedido) => pedido.creado_en.toISOString(),
  total: (pedido) => Number(pedido.total),
};

export const pedidoConItemsResolvers: PedidoConItemsResolvers = {
  ...pedidoResolvers,
  items: (pedido) => pedido.items,
};

export const pedidoItemResolvers: PedidoItemResolvers = {
  precioUnitario: (item) => Number(item.precio_unitario),
  subtotal: (item) => Number(item.precio_unitario) * item.cantidad,
  producto: async (item, _args, contexto) => {
    const producto = await contexto.loaders.productos.load(item.producto_id);
    if (!producto) {
      throw new GraphQLError("No se encontró el producto del pedido.", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    return producto;
  },
};
