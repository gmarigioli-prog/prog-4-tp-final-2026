import type { Request, Response } from "express";
import { obtenerSesion } from "../middleware/sesion";
import type { Sesion, UsuarioSesion } from "../tipos";
import { crearLoaders } from "./loaders";
import type { Cargadores } from "./loaders";

export type RespuestaContexto = Pick<Response, "cookie" | "clearCookie">;

export interface Contexto {
  usuario: UsuarioSesion | null;
  sesion: Sesion | null;
  loaders: Cargadores;
  solicitud: Request;
  respuesta: RespuestaContexto | null;
}

export function crearContexto(
  req: Request,
  res?: RespuestaContexto,
): Contexto {
  const sesion = obtenerSesion(req);
  return {
    usuario: sesion?.usuario ?? null,
    sesion,
    loaders: crearLoaders(),
    solicitud: req,
    respuesta: res ?? null,
  };
}
