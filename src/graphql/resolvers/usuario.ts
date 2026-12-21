import { GraphQLError } from "graphql";
import { z } from "zod";
import type { UsuarioResolvers } from "../tipos-generados";
import type { Contexto } from "../contexto";
import type { UsuarioSesion } from "../../tipos";
import * as usuarios from "../../services/usuarios.service";
import { crearSesion } from "../../middleware/sesion";
import type { MutationLoginArgs } from "../tipos-generados";

const entradaLoginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

type EntradaLogin = z.infer<typeof entradaLoginSchema>;

export function validarEntradaLogin(entrada: unknown): EntradaLogin {
  const resultado = entradaLoginSchema.safeParse(entrada);
  if (!resultado.success) {
    throw new GraphQLError(
      resultado.error.issues.map((incidencia) => incidencia.message).join("; "),
      { extensions: { code: "BAD_USER_INPUT" } },
    );
  }
  return resultado.data;
}

export async function resolverLogin(
  _padre: Record<PropertyKey, never>,
  entrada: Partial<MutationLoginArgs>,
  contexto: Contexto,
): Promise<UsuarioSesion> {
  const credenciales = validarEntradaLogin(entrada);
  const usuario = await usuarios.autenticar(
    credenciales.username,
    credenciales.password,
  );
  if (!usuario) {
    throw new GraphQLError("Usuario o contraseña incorrectos.", {
      extensions: {
        code: "UNAUTHENTICATED",
        http: { status: 401 },
      },
    });
  }
  if (!contexto.respuesta) {
    throw new GraphQLError("No se pudo iniciar la sesión.", {
      extensions: { code: "INTERNAL_SERVER_ERROR" },
    });
  }
  const usuarioSesion: UsuarioSesion = {
    id: usuario.id,
    username: usuario.username,
    rol: usuario.rol,
    nombre: usuario.nombre,
  };
  crearSesion(contexto.solicitud, contexto.respuesta, usuarioSesion);
  return usuarioSesion;
}

export const usuarioResolvers: UsuarioResolvers = {};
