import { afterAll, beforeAll, describe, expect, test } from "vitest";
import * as db from "../../src/db";
import type { Rol } from "../../src/tipos";
import {
  agente,
  crearUsuarioDePrueba,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
  type Agente,
} from "../helpers";

const clave = "Clave_Cola_2026!";
const usuarios: string[] = [];
const clientes: string[] = [];
let secuencia = 0;
let productoId: number;

async function iniciarSesion(rol: Rol): Promise<{ http: Agente; csrf: string }> {
  const username = `cola_${rol}_${Date.now()}_${secuencia++}`;
  usuarios.push(username);
  await crearUsuarioDePrueba(username, clave, rol);

  const http = agente();
  const login = await solicitudGraphql(
    http,
    `mutation { login(username: "${username}", password: "${clave}") { id rol } }`,
  );
  expect(login.body.data.login.rol).toBe(rol);
  const csrf = await tokenCsrf(http);
  if (!csrf) throw new Error("No se obtuvo el token CSRF de prueba.");
  return { http, csrf };
}

async function insertarPedido(
  estado = "PENDIENTE",
  mesa = `cola-${Date.now()}-${secuencia++}`,
  creadoEn = new Date(),
): Promise<number> {
  const cliente = `cola-cliente-${Date.now()}-${secuencia++}`;
  clientes.push(cliente);
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO pedidos (mesa, cliente, estado, total, creado_en)
     VALUES ($1, $2, $3, 7360, $4)
     RETURNING id`,
    [mesa, cliente, estado, creadoEn],
  );
  await db.query(
    `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
     VALUES ($1, $2, 1, 7360)`,
    [rows[0].id, productoId],
  );
  return rows[0].id;
}

function operacionCambiarEstado(id: number, estado: string) {
  return `mutation { cambiarEstadoPedido(id: "${id}", estado: "${estado}") { id estado } }`;
}

describe("Cola operativa de pedidos", () => {
  beforeAll(async () => {
    await prepararBase();
    const { rows } = await db.query<{ id: number }>(
      "SELECT id FROM productos ORDER BY id LIMIT 1",
    );
    productoId = rows[0].id;
  });

  afterAll(async () => {
    await db.query("DELETE FROM pedidos WHERE cliente = ANY($1::text[])", [
      clientes,
    ]);
    await db.query("DELETE FROM usuarios WHERE username = ANY($1::text[])", [
      usuarios,
    ]);
  });

  test.each(["admin", "barista", "mozo"] as const)(
    "permite al rol %s consultar la cola con contenido y fecha",
    async (rol) => {
      const mesa = `cola-${rol}-${Date.now()}-${secuencia++}`;
      const id = await insertarPedido("PENDIENTE", mesa);
      const { http, csrf } = await iniciarSesion(rol);
      const respuesta = await solicitudGraphql(
        http,
        `query($mesa: String!) {
          pedidos(estado: "PENDIENTE", mesa: $mesa) {
            id estado total creadoEn items { cantidad producto { id nombre } }
          }
        }`,
        { mesa },
        csrf,
      );

      expect(respuesta.body.errors).toBeUndefined();
      const pedido = respuesta.body.data.pedidos.find(
        (item: { id: string }) => Number(item.id) === id,
      );
      expect(pedido).toBeDefined();
      expect(pedido.creadoEn).toEqual(expect.any(String));
      expect(pedido.items).toHaveLength(1);
      expect(pedido.items[0].producto.id).toBe(String(productoId));
    },
  );

  test("rechaza la consulta de cola sin sesión o con rol cliente", async () => {
    const anonimo = await solicitudGraphql(agente(), "query { pedidos { id } }");
    expect(anonimo.body.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");

    const { http, csrf } = await iniciarSesion("cliente");
    const cliente = await solicitudGraphql(
      http,
      "query { pedidos { id } }",
      undefined,
      csrf,
    );
    expect(cliente.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  test.each(["ENTREGADO", "CANCELADO", "estado_desconocido"])(
    "rechaza estado fuera de la cola activa: %s",
    async (estado) => {
      const { http, csrf } = await iniciarSesion("barista");
      const respuesta = await solicitudGraphql(
        http,
        `query { pedidos(estado: "${estado}") { id } }`,
        undefined,
        csrf,
      );
      expect(respuesta.body.errors?.[0]?.extensions?.code).toBe(
        "BAD_USER_INPUT",
      );
    },
  );

  test("ordena los pedidos por fecha de creación ascendente", async () => {
    const mesa = `cola-orden-${Date.now()}`;
    const fechaAntigua = new Date("2025-01-01T10:00:00.000Z");
    const fechaReciente = new Date("2025-01-02T10:00:00.000Z");
    const antiguo = await insertarPedido("PENDIENTE", mesa, fechaAntigua);
    const reciente = await insertarPedido("PENDIENTE", mesa, fechaReciente);
    const { http, csrf } = await iniciarSesion("barista");
    const respuesta = await solicitudGraphql(
      http,
      `query($mesa: String!) {
        pedidos(estado: "PENDIENTE", mesa: $mesa) { id creadoEn }
      }`,
      { mesa },
      csrf,
    );

    expect(respuesta.body.errors).toBeUndefined();
    expect(
      respuesta.body.data.pedidos.map((pedido: { id: string }) =>
        Number(pedido.id),
      ),
    ).toEqual([antiguo, reciente]);
  });

  test("la cola sin filtro excluye los estados terminales", async () => {
    const mesa = `cola-activa-${Date.now()}`;
    const activo = await insertarPedido("PENDIENTE", mesa);
    await insertarPedido("ENTREGADO", mesa);
    await insertarPedido("CANCELADO", mesa);
    const { http, csrf } = await iniciarSesion("mozo");
    const respuesta = await solicitudGraphql(
      http,
      `query($mesa: String!) { pedidos(mesa: $mesa) { id estado } }`,
      { mesa },
      csrf,
    );

    expect(respuesta.body.errors).toBeUndefined();
    expect(
      respuesta.body.data.pedidos.map((pedido: { id: string }) =>
        Number(pedido.id),
      ),
    ).toEqual([activo]);
    expect(
      respuesta.body.data.pedidos.every(
        (pedido: { estado: string }) =>
          pedido.estado === "PENDIENTE" ||
          pedido.estado === "EN_PREPARACION" ||
          pedido.estado === "LISTO",
      ),
    ).toBe(true);
  });

  test.each(["admin", "barista", "mozo"] as const)(
    "permite cambiar el estado al rol %s",
    async (rol) => {
      const id = await insertarPedido();
      const { http, csrf } = await iniciarSesion(rol);
      const respuesta = await solicitudGraphql(
        http,
        operacionCambiarEstado(id, "EN_PREPARACION"),
        undefined,
        csrf,
      );
      expect(respuesta.body.errors).toBeUndefined();
      expect(respuesta.body.data.cambiarEstadoPedido.estado).toBe(
        "EN_PREPARACION",
      );
    },
  );

  test("rechaza cambios sin sesión y para rol cliente sin alterar el pedido", async () => {
    const id = await insertarPedido();
    const anonimo = agente();
    const csrfAnonimo = await tokenCsrf(anonimo);
    const sinSesion = await solicitudGraphql(
      anonimo,
      operacionCambiarEstado(id, "EN_PREPARACION"),
      undefined,
      csrfAnonimo ?? undefined,
    );
    expect(sinSesion.body.errors?.[0]?.extensions?.code).toBe(
      "UNAUTHENTICATED",
    );

    const { http, csrf } = await iniciarSesion("cliente");
    const denegado = await solicitudGraphql(
      http,
      operacionCambiarEstado(id, "EN_PREPARACION"),
      undefined,
      csrf,
    );
    expect(denegado.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    const { rows } = await db.query<{ estado: string }>(
      "SELECT estado FROM pedidos WHERE id = $1",
      [id],
    );
    expect(rows[0].estado).toBe("PENDIENTE");
  });

  test("rechaza transición inválida y pedido inexistente con errores estables", async () => {
    const id = await insertarPedido();
    const { http, csrf } = await iniciarSesion("barista");
    const invalida = await solicitudGraphql(
      http,
      operacionCambiarEstado(id, "LISTO"),
      undefined,
      csrf,
    );
    expect(invalida.body.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");

    const inexistente = await solicitudGraphql(
      http,
      operacionCambiarEstado(2147483647, "EN_PREPARACION"),
      undefined,
      csrf,
    );
    expect(inexistente.body.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");

    const { rows } = await db.query<{ estado: string }>(
      "SELECT estado FROM pedidos WHERE id = $1",
      [id],
    );
    expect(rows[0].estado).toBe("PENDIENTE");
  });

  test("rechaza la matriz completa de transiciones no permitidas sin modificar pedidos", async () => {
    const estados = [
      "PENDIENTE",
      "EN_PREPARACION",
      "LISTO",
      "ENTREGADO",
      "CANCELADO",
    ];
    const permitidas = new Map<string, string[]>([
      ["PENDIENTE", ["EN_PREPARACION", "CANCELADO"]],
      ["EN_PREPARACION", ["LISTO"]],
      ["LISTO", ["ENTREGADO"]],
      ["ENTREGADO", []],
      ["CANCELADO", []],
    ]);
    const { http, csrf } = await iniciarSesion("barista");

    for (const actual of estados) {
      for (const objetivo of estados) {
        if (permitidas.get(actual)?.includes(objetivo)) continue;
        const id = await insertarPedido(actual);
        const respuesta = await solicitudGraphql(
          http,
          operacionCambiarEstado(id, objetivo),
          undefined,
          csrf,
        );
        expect(respuesta.body.errors?.[0]?.extensions?.code).toBe(
          "BAD_USER_INPUT",
        );
        const { rows } = await db.query<{ estado: string }>(
          "SELECT estado FROM pedidos WHERE id = $1",
          [id],
        );
        expect(rows[0].estado).toBe(actual);
      }
    }
  });

  test("valida CSRF doble y rechaza mutaciones por GET", async () => {
    const id = await insertarPedido();
    const { http, csrf } = await iniciarSesion("barista");
    const operacion = operacionCambiarEstado(id, "EN_PREPARACION");

    const sinToken = await solicitudGraphql(http, operacion);
    expect(sinToken.status).toBe(403);
    expect(sinToken.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    const tokenInvalido = await solicitudGraphql(
      http,
      operacion,
      undefined,
      `${csrf}-invalido`,
    );
    expect(tokenInvalido.status).toBe(403);
    expect(tokenInvalido.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    const get = await http.get("/graphql").query({ query: operacion });
    expect(get.status).toBe(405);
  });

  test("serializa dos transiciones concurrentes y rechaza la repetida", async () => {
    const id = await insertarPedido();
    const { http, csrf } = await iniciarSesion("barista");
    const operacion = operacionCambiarEstado(id, "EN_PREPARACION");
    const respuestas = await Promise.all([
      solicitudGraphql(http, operacion, undefined, csrf),
      solicitudGraphql(http, operacion, undefined, csrf),
    ]);
    const exitosas = respuestas.filter(
      (respuesta) => !respuesta.body.errors?.length,
    );
    const rechazadas = respuestas.filter(
      (respuesta) =>
        respuesta.body.errors?.[0]?.extensions?.code === "BAD_USER_INPUT",
    );

    expect(exitosas).toHaveLength(1);
    expect(rechazadas).toHaveLength(1);
    const { rows } = await db.query<{ estado: string }>(
      "SELECT estado FROM pedidos WHERE id = $1",
      [id],
    );
    expect(rows[0].estado).toBe("EN_PREPARACION");
  });
});
