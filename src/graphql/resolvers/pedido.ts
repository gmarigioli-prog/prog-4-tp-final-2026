import { GraphQLError } from "graphql";
import type {
  PedidoResolvers,
  PedidoConItemsResolvers,
  PedidoItemResolvers,
  PedidoSeguimientoResolvers,
} from "../tipos-generados";
import { requerirPersonal } from "../seguridad";

export const pedidoResolvers: PedidoResolvers = {
  creadoEn: (pedido) => pedido.creado_en.toISOString(),
  total: (pedido) => Number(pedido.total),
  items: (_pedido, _args, contexto) => {
    requerirPersonal(contexto);
    return contexto.loaders.itemsPedido.load(_pedido.id);
  },
};

export const pedidoConItemsResolvers: PedidoConItemsResolvers = {
  ...pedidoResolvers,
  items: (pedido, _args, contexto) => {
    requerirPersonal(contexto);
    return pedido.items;
  },
};

export const pedidoSeguimientoResolvers: PedidoSeguimientoResolvers = {
  creadoEn: (pedido) => pedido.creado_en.toISOString(),
  total: (pedido) => Number(pedido.total),
  items: (pedido, _args, contexto) => {
    requerirPersonal(contexto);
    return pedido.items;
  },
};

export const pedidoItemResolvers: PedidoItemResolvers = {
  precioUnitario: (item) => Number(item.precio_unitario),
  subtotal: (item) => Number(item.precio_unitario) * item.cantidad,
  producto: async (item, _args, contexto) => {
    requerirPersonal(contexto);
    const producto = await contexto.loaders.productos.load(item.producto_id);
    if (!producto) {
      throw new GraphQLError("No se encontró el producto del pedido.", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    return producto;
  },
};
