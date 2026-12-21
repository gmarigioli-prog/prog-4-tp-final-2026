import DataLoader from "dataloader";
import * as db from "../db";
import { calcularPrecio } from "../catalogo";
import type { PedidoItem, Producto, ProductoConPrecio } from "../tipos";

export interface Cargadores {
  itemsPedido: DataLoader<number, PedidoItem[]>;
  productos: DataLoader<number, ProductoConPrecio | null>;
}

export function crearLoaders(): Cargadores {
  return {
    itemsPedido: new DataLoader(async (ids) => {
      const idsPedido = Array.from(ids);
      const { rows } = await db.query<PedidoItem>(
        `SELECT pi.*, pr.nombre AS producto_nombre
           FROM pedido_items pi
           JOIN productos pr ON pr.id = pi.producto_id
          WHERE pi.pedido_id = ANY($1::int[])
          ORDER BY pi.id`,
        [idsPedido],
      );
      const porPedido = new Map<number, PedidoItem[]>();
      for (const item of rows) {
        const items = porPedido.get(item.pedido_id) ?? [];
        items.push(item);
        porPedido.set(item.pedido_id, items);
      }
      return idsPedido.map((id) => porPedido.get(id) ?? []);
    }),
    productos: new DataLoader(async (ids) => {
      const idsProducto = Array.from(ids);
      const { rows } = await db.query<Producto>(
        "SELECT * FROM productos WHERE id = ANY($1::int[])",
        [idsProducto],
      );
      const porId = new Map(
        rows.map((producto) => [
          producto.id,
          { ...producto, precio: calcularPrecio(producto) },
        ]),
      );
      return idsProducto.map((id) => porId.get(id) ?? null);
    }),
  };
}
