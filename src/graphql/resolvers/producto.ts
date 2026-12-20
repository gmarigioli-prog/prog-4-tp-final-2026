import { calcularPrecio } from "../../catalogo";
import type { ProductoResolvers } from "../tipos-generados";

export const productoResolvers: ProductoResolvers = {
  precio: (producto) => calcularPrecio(producto),
  precioBase: (producto) => Number(producto.precio_base),
  precioPorGramo: (producto) => Number(producto.precio_por_gramo),
};
