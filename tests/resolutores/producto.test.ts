import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Request } from "express";
import type { ProductoConPrecio } from "../../src/tipos";
import { crearContexto } from "../../src/graphql/contexto";

vi.mock("../../src/services/catalogo.service", () => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  variedades: vi.fn(),
}));

import * as catalogo from "../../src/services/catalogo.service";
import { resolverProductos, resolverProducto } from "../../src/graphql/resolvers/consulta";

const producto: ProductoConPrecio = {
  id: 8,
  nombre: "Espresso Pocillo Brasil",
  tipo: "espresso",
  variedad: "Brasil",
  tamano: "Pocillo",
  gramos: 18,
  precio_base: 2500,
  precio_por_gramo: 140,
  descripcion: "Café de prueba",
  activo: true,
  precio: 5020,
};
const contexto = crearContexto({ headers: {} } as Request);

describe("Resolvers de catálogo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("delegan los filtros y conservan el precio calculado por el servicio", async () => {
    vi.mocked(catalogo.listar).mockResolvedValue([producto]);

    const resultado = await resolverProductos(
      {},
      { filtro: { tipo: "espresso", variedad: "Brasil", texto: "Pocillo" } },
      contexto,
    );

    expect(catalogo.listar).toHaveBeenCalledWith({
      tipo: "espresso",
      variedad: "Brasil",
      q: "Pocillo",
    });
    expect(resultado[0].precio).toBe(5020);
  });

  test("devuelve null si el servicio no encuentra el producto", async () => {
    vi.mocked(catalogo.obtener).mockResolvedValue(null);

    const resultado = await resolverProducto({}, { id: "99999" }, contexto);

    expect(catalogo.obtener).toHaveBeenCalledWith("99999");
    expect(resultado).toBeNull();
  });
});
