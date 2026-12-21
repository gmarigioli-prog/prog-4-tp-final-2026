import type { NextFunction, Request, Response } from "express";
import {
  getOperationAST,
  parse,
  GraphQLError,
  type DocumentNode,
  type FragmentDefinitionNode,
  type SelectionNode,
} from "graphql";
import { leerCookies, obtenerSesion } from "../middleware/sesion";
import type { Contexto } from "./contexto";
import type { Rol } from "../tipos";

const rolesPersonal: ReadonlySet<Rol> = new Set(["admin", "barista", "mozo"]);

export function requerirPersonal(contexto: Contexto): void {
  if (!contexto.usuario) {
    throw new GraphQLError("Necesitás iniciar sesión.", {
      extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
    });
  }
  if (!rolesPersonal.has(contexto.usuario.rol)) {
    throw new GraphQLError("No tenés permiso para operar la cola.", {
      extensions: { code: "FORBIDDEN", http: { status: 403 } },
    });
  }
}

function obtenerCampos(
  cuerpo: unknown,
): { consulta: string; operacion: string | undefined } | null {
  if (typeof cuerpo !== "object" || cuerpo === null || !("query" in cuerpo)) {
    return null;
  }
  const registro = cuerpo as Record<string, unknown>;
  if (typeof registro.query !== "string") return null;
  return {
    consulta: registro.query,
    operacion:
      typeof registro.operationName === "string"
        ? registro.operationName
        : undefined,
  };
}

function tieneMutacionProtegida(
  selecciones: readonly SelectionNode[],
  fragmentos: ReadonlyMap<string, FragmentDefinitionNode>,
  visitados: ReadonlySet<string> = new Set(),
): boolean {
  for (const seleccion of selecciones) {
    if (seleccion.kind === "Field") {
      if (seleccion.name.value !== "login") return true;
      continue;
    }
    if (seleccion.kind === "InlineFragment") {
      if (
        tieneMutacionProtegida(
          seleccion.selectionSet.selections,
          fragmentos,
          visitados,
        )
      ) {
        return true;
      }
      continue;
    }
    const fragmento = fragmentos.get(seleccion.name.value);
    if (fragmento && !visitados.has(fragmento.name.value)) {
      const nuevosVisitados = new Set(visitados);
      nuevosVisitados.add(fragmento.name.value);
      if (
        tieneMutacionProtegida(
          fragmento.selectionSet.selections,
          fragmentos,
          nuevosVisitados,
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

function responderProhibido(res: Response, mensaje: string): void {
  res.status(403).json({
    errors: [{ message: mensaje, extensions: { code: "FORBIDDEN" } }],
  });
}

export function protegerMutacionesGraphql(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (req.method !== "POST") {
    next();
    return;
  }

  const entrada = obtenerCampos(req.body as unknown);
  if (!entrada) {
    next();
    return;
  }

  let documento: DocumentNode;
  try {
    documento = parse(entrada.consulta);
  } catch {
    next();
    return;
  }

  const operacion = getOperationAST(documento, entrada.operacion);
  if (
    !operacion ||
    operacion.operation !== "mutation" ||
    !tieneMutacionProtegida(
      operacion.selectionSet.selections,
      new Map(
        documento.definitions
          .filter(
            (definicion): definicion is FragmentDefinitionNode =>
              definicion.kind === "FragmentDefinition",
          )
          .map((fragmento) => [fragmento.name.value, fragmento]),
      ),
    )
  ) {
    next();
    return;
  }

  const origen = req.headers.origin;
  const anfitrion = req.headers.host;
  if (origen && anfitrion) {
    try {
      if (new URL(origen).host !== anfitrion) {
        responderProhibido(res, "Origen no permitido.");
        return;
      }
    } catch {
      responderProhibido(res, "Origen inválido.");
      return;
    }
  }

  const sesion = obtenerSesion(req);
  const cookie = leerCookies(req).csrf;
  const recibido = req.get("X-CSRF-Token");
  const esperado = sesion?.csrfToken ?? cookie;
  if (
    !esperado ||
    !recibido ||
    recibido !== esperado ||
    (sesion !== null && cookie !== sesion.csrfToken)
  ) {
    responderProhibido(res, "Token anti-CSRF inválido o ausente.");
    return;
  }

  next();
}

interface ComplejidadOperacion {
  profundidad: number;
  alias: number;
  costo: number;
}

function medirComplejidad(
  selecciones: readonly SelectionNode[],
  fragmentos: ReadonlyMap<string, FragmentDefinitionNode>,
  profundidad: number,
  visitados: ReadonlySet<string> = new Set(),
): ComplejidadOperacion {
  const resultado: ComplejidadOperacion = {
    profundidad,
    alias: 0,
    costo: 0,
  };
  for (const seleccion of selecciones) {
    if (seleccion.kind === "Field") {
      resultado.profundidad = Math.max(
        resultado.profundidad,
        profundidad + 1,
      );
      resultado.alias += seleccion.alias ? 1 : 0;
      resultado.costo += 1;
      const anidado = medirComplejidad(
        seleccion.selectionSet?.selections ?? [],
        fragmentos,
        profundidad + 1,
        visitados,
      );
      resultado.profundidad = Math.max(
        resultado.profundidad,
        anidado.profundidad,
      );
      resultado.alias += anidado.alias;
      resultado.costo += anidado.costo;
    } else if (seleccion.kind === "InlineFragment") {
      const anidado = medirComplejidad(
        seleccion.selectionSet.selections,
        fragmentos,
        profundidad,
        visitados,
      );
      resultado.profundidad = Math.max(
        resultado.profundidad,
        anidado.profundidad,
      );
      resultado.alias += anidado.alias;
      resultado.costo += anidado.costo;
    } else {
      const fragmento = fragmentos.get(seleccion.name.value);
      if (!fragmento || visitados.has(fragmento.name.value)) continue;
      const nuevosVisitados = new Set(visitados);
      nuevosVisitados.add(fragmento.name.value);
      const anidado = medirComplejidad(
        fragmento.selectionSet.selections,
        fragmentos,
        profundidad,
        nuevosVisitados,
      );
      resultado.profundidad = Math.max(
        resultado.profundidad,
        anidado.profundidad,
      );
      resultado.alias += anidado.alias;
      resultado.costo += anidado.costo;
    }
  }
  return resultado;
}

export function limitarOperacionGraphql(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const entrada = obtenerCampos(req.body as unknown);
  if (!entrada) {
    next();
    return;
  }

  let documento: DocumentNode;
  try {
    documento = parse(entrada.consulta);
  } catch {
    next();
    return;
  }
  const operacion = getOperationAST(documento, entrada.operacion);
  if (!operacion) {
    next();
    return;
  }

  const fragmentos = new Map(
    documento.definitions
      .filter(
        (definicion): definicion is FragmentDefinitionNode =>
          definicion.kind === "FragmentDefinition",
      )
      .map((fragmento) => [fragmento.name.value, fragmento]),
  );
  const complejidad = medirComplejidad(
    operacion.selectionSet.selections,
    fragmentos,
    0,
  );
  if (
    complejidad.profundidad > 8 ||
    complejidad.alias > 10 ||
    complejidad.costo > 1000
  ) {
    res.status(400).json({
      errors: [
        {
          message: "La consulta GraphQL excede los límites permitidos.",
          extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
        },
      ],
    });
    return;
  }
  next();
}

export function esSolicitudLoginGraphql(cuerpo: unknown): boolean {
  const entrada = obtenerCampos(cuerpo);
  if (!entrada) return false;

  let documento: DocumentNode;
  try {
    documento = parse(entrada.consulta);
  } catch {
    return false;
  }
  const operacion = getOperationAST(documento, entrada.operacion);
  if (!operacion || operacion.operation !== "mutation") return false;
  const fragmentos = new Map(
    documento.definitions
      .filter(
        (definicion): definicion is FragmentDefinitionNode =>
          definicion.kind === "FragmentDefinition",
      )
      .map((fragmento) => [fragmento.name.value, fragmento]),
  );
  return tieneCampoLogin(
    operacion.selectionSet.selections,
    fragmentos,
    new Set(),
  );
}

function tieneCampoLogin(
  selecciones: readonly SelectionNode[],
  fragmentos: ReadonlyMap<string, FragmentDefinitionNode>,
  visitados: ReadonlySet<string>,
): boolean {
  for (const seleccion of selecciones) {
    if (seleccion.kind === "Field" && seleccion.name.value === "login") {
      return true;
    }
    if (seleccion.kind === "InlineFragment") {
      if (
        tieneCampoLogin(
          seleccion.selectionSet.selections,
          fragmentos,
          visitados,
        )
      ) {
        return true;
      }
    } else if (seleccion.kind === "FragmentSpread") {
      const fragmento = fragmentos.get(seleccion.name.value);
      if (fragmento && !visitados.has(fragmento.name.value)) {
        const nuevosVisitados = new Set(visitados);
        nuevosVisitados.add(fragmento.name.value);
        if (
          tieneCampoLogin(
            fragmento.selectionSet.selections,
            fragmentos,
            nuevosVisitados,
          )
        ) {
          return true;
        }
      }
    }
  }
  return false;
}
