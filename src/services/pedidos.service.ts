import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { Pedido, PedidoConItems, PedidoItem, Producto } from '../tipos';

/** Un renglón del pedido, tal como llega en el cuerpo de la petición. */
export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

/** Pedido nuevo, tal como llega en el cuerpo de la petición. */
export interface NuevoPedido {
  mesa: string;
  cliente: string;
  items: ItemPedido[];
}

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

export type EstadoPedido =
  | 'PENDIENTE'
  | 'EN_PREPARACION'
  | 'LISTO'
  | 'ENTREGADO'
  | 'CANCELADO';

const estadosActivos = ['PENDIENTE', 'EN_PREPARACION', 'LISTO'] as const;
const estadosPedido: readonly EstadoPedido[] = [
  ...estadosActivos,
  'ENTREGADO',
  'CANCELADO',
];
const transicionesPermitidas: Record<EstadoPedido, readonly EstadoPedido[]> = {
  PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['LISTO'],
  LISTO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};
const estadosHistoricos = ['abierto', 'preparando', 'listo', 'entregado'];

export class TransicionEstadoInvalidaError extends Error {
  readonly status = 400;

  constructor(estadoActual: string, estadoSolicitado: string) {
    super(`No se puede cambiar el pedido de ${estadoActual} a ${estadoSolicitado}.`);
    this.name = 'TransicionEstadoInvalidaError';
  }
}

function esEstadoPedido(estado: string): estado is EstadoPedido {
  return estadosPedido.some((estadoValido) => estadoValido === estado);
}

function errorValidacion(mensaje: string): Error & { status: number } {
  return Object.assign(new Error(mensaje), { status: 400 });
}

/**
 * Servicio de pedidos.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Validación de entrada débil o insuficiente (OWASP A04:2021)
 * -----------------------------------------------------------------------------
 * No se valida nada de lo que llega en el cuerpo de la petición:
 *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
 *    cero, un número decimal o un texto.
 *  - No hay un máximo de items ni de cantidad (DoS / facturas absurdas).
 *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
 *  - Si el productoId no existe, la excepción sube y se filtra el stack.
 *
 * La corrección es validar TIPO (entero), RANGO (1..N), LONGITUD y FORMATO
 * de cada campo en el servidor, usando listas blancas.
 * -----------------------------------------------------------------------------
 */

/**
 * Crea un pedido a partir de una lista de items { productoId, cantidad }.
 * Total = suma de calcularPrecio(producto) x cantidad
 */

// Función de validación de pedido, que lanza un error si el pedido es inválido.
export async function validarPedido(nuevoPedido: NuevoPedido): Promise<void> {
const MESA_VALIDA = /^(?:[1-9]|1\d|20)$/; // Mesas del 1 al 20
const CLIENTE_VALIDO = /^[\p{L}\p{M}][\p{L}\p{M} '-]{0,49}$/u; // Nombre de 1 a 50 caracteres
  if (
    typeof nuevoPedido.mesa !== 'string' ||
    !MESA_VALIDA.test(nuevoPedido.mesa)
  ) {
    throw errorValidacion('Mesa inválida');
  }

if (typeof nuevoPedido.cliente !== 'string') {
  throw errorValidacion('Cliente inválido');
}

const cliente = nuevoPedido.cliente.trim();
if (!CLIENTE_VALIDO.test(cliente)) {
  throw errorValidacion('Cliente inválido');
}

  if (
    !Array.isArray(nuevoPedido.items) ||
    nuevoPedido.items.length < 1 ||
    nuevoPedido.items.length > 20
  ) {
    throw errorValidacion('Cantidad de productos inválida');
  }

  for (const item of nuevoPedido.items) {
    if (
      !item ||
      !Number.isSafeInteger(item.productoId) ||
      item.productoId < 1 ||
      !(await buscarProducto(item.productoId)) ||
      !Number.isInteger(item.cantidad) ||
      item.cantidad < 1 ||
      item.cantidad > 50
    ) {
      throw errorValidacion('Producto o cantidad inválidos');
    }
  }
}

export async function crear({ mesa, cliente, items }: NuevoPedido): Promise<PedidoConItems | null> {
  //  Arreglada con función de lista blanca agregada arriba
  await validarPedido({ mesa, cliente, items });

  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];


  for (const item of items) {
    // Si el producto no existe, buscarProducto devuelve null y `precio`
    // revienta con un TypeError cuyo stack se filtra al cliente.
    const producto = await buscarProducto(item.productoId);
   
    const precioUnitario = calcularPrecio(producto);
    filas.push({
      productoId: producto.id,
      cantidad: item.cantidad,
      precioUnitario,
    });
  }

  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0
  );

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total)
     VALUES ($1, $2, 'PENDIENTE', $3)
     RETURNING *`,
    [mesa, cliente, total]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return obtenerConItems(pedido.id);
}

/** Busca un producto por id (helper interno). */
async function buscarProducto(productoId: number): Promise<Producto> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [productoId]);
  return rows[0];
}

/** Lista pedidos (con filtro opcional por mesa). */
export async function listar(mesa?: string): Promise<Pedido[]> {
  // Inyección SQL corregida: consulta parametrizada.
  let sql = 'SELECT * FROM pedidos';
  if (mesa) sql += ` WHERE mesa = $1`;
  sql += ' ORDER BY id DESC';

  const { rows } = await db.query<Pedido>(sql, mesa ? [mesa] : []);
  return rows;
}

/** Lista la cola activa, con filtros parametrizados y orden de creación. */
export async function listarCola(
  estado?: (typeof estadosActivos)[number],
  mesa?: string,
  limite?: number,
): Promise<Pedido[]> {
  const parametros: unknown[] = [estado ? [estado] : estadosActivos];
  const condiciones = ['estado = ANY($1::text[])'];
  if (mesa !== undefined) {
    parametros.push(mesa);
    condiciones.push(`mesa = $${parametros.length}`);
  }
  let sql = `SELECT * FROM pedidos
      WHERE ${condiciones.join(' AND ')}
      ORDER BY creado_en ASC, id ASC`;
  if (limite !== undefined) {
    parametros.push(limite);
    sql += ` LIMIT $${parametros.length}`;
  }
  const { rows } = await db.query<Pedido>(sql, parametros);
  return rows;
}

/** Devuelve un pedido con sus items. */
export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [id]
  );

  return { ...pedido, items };
}

/** Cambia el estado bajo bloqueo de fila para serializar transiciones concurrentes. */
export async function cambiarEstado(
  id: Id,
  estado: string,
): Promise<Pedido | null> {
  if (!esEstadoPedido(estado)) {
    throw new TransicionEstadoInvalidaError('desconocido', estado);
  }

  const cliente = await db.pool.connect();
  let transaccionAbierta = false;
  try {
    await cliente.query('BEGIN');
    transaccionAbierta = true;
    const { rows: pedidos } = await cliente.query<Pedido>(
      'SELECT * FROM pedidos WHERE id = $1 FOR UPDATE',
      [id],
    );
    const pedido = pedidos[0];
    if (!pedido) {
      await cliente.query('COMMIT');
      transaccionAbierta = false;
      return null;
    }
    if (!esEstadoPedido(pedido.estado)) {
      throw new Error(`Estado persistido desconocido para el pedido ${pedido.id}.`);
    }
    if (!transicionesPermitidas[pedido.estado].includes(estado)) {
      throw new TransicionEstadoInvalidaError(pedido.estado, estado);
    }

    const { rows } = await cliente.query<Pedido>(
      'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
      [estado, id],
    );
    await cliente.query('COMMIT');
    transaccionAbierta = false;
    return rows[0] ?? null;
  } catch (error) {
    if (transaccionAbierta) await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}
