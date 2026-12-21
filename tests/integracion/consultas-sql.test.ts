import { beforeAll, describe, expect, test, vi } from "vitest";
import * as db from "../../src/db";
import {
  agente,
  crearUsuarioDePrueba,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "../helpers";

describe("Consultas SQL de la cola", () => {
  beforeAll(async () => {
    await prepararBase();
  });

  test("20 pedidos con ítems y productos no generan una consulta SQL por ítem", async () => {
    const marca = `cola-sql-${Date.now()}`;
    const username = `cola_sql_${Date.now()}`;
    const password = "Clave_SQL_2026!";
    await crearUsuarioDePrueba(username, password, "barista");
    const http = agente();
    const login = await solicitudGraphql(
      http,
      `mutation { login(username: "${username}", password: "${password}") { id } }`,
    );
    expect(login.body.errors).toBeUndefined();
    const csrf = await tokenCsrf(http);
    if (!csrf) throw new Error("No se obtuvo el token CSRF de prueba.");

    const { rows: productos } = await db.query<{ id: number }>(
      "SELECT id FROM productos ORDER BY id LIMIT 1",
    );
    const { rows: pedidos } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       SELECT $1, $2, 'PENDIENTE', 100
         FROM generate_series(1, 20)
       RETURNING id`,
      [marca, marca],
    );
    const ids = pedidos.map((pedido) => pedido.id);
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       SELECT unnest($1::int[]), $2, 1, 100`,
      [ids, productos[0].id],
    );

    const consultas: string[] = [];
    const original = db.query;
    const spy = vi.spyOn(db, "query").mockImplementation(async (texto, parametros) => {
      consultas.push(texto);
      return original(texto, parametros);
    });
    try {
      const respuesta = await solicitudGraphql(
        http,
        `query($mesa: String!) {
          pedidos(estado: "PENDIENTE", mesa: $mesa) {
            id items { cantidad producto { id nombre } }
          }
        }`,
        { mesa: marca },
        csrf,
      );

      expect(respuesta.body.errors).toBeUndefined();
      expect(respuesta.body.data.pedidos).toHaveLength(20);
      expect(consultas.length).toBeLessThan(20);
    } finally {
      spy.mockRestore();
      await db.query("DELETE FROM pedidos WHERE cliente = $1", [marca]);
      await db.query("DELETE FROM usuarios WHERE username = $1", [username]);
    }
  });
});
