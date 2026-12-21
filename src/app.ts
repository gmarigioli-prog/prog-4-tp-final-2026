import path from "path";
import crypto from "crypto";
import { readFileSync } from "node:fs";
import express from "express";
import helmet from "helmet";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";

import config from "./config";
import { rutaNoEncontrada, manejadorErrores } from "./middleware/errores";
import { leerCookies, obtenerSesion } from "./middleware/sesion";
import { crearContexto } from "./graphql/contexto";
import { resolvers } from "./graphql/resolvers";
import {
  limitarOperacionGraphql,
  protegerMutacionesGraphql,
} from "./graphql/seguridad";
import authRoutes from "./routes/auth.routes";
import productosRoutes from "./routes/productos.routes";
import pedidosRoutes from "./routes/pedidos.routes";
import reportesRoutes from "./routes/reportes.routes";
import comentariosRoutes from "./routes/comentarios.routes";
import adminRoutes from "./routes/admin.routes";
import debugRoutes from "./routes/debug.routes";
import { limitarIntentosLogin } from "./routes/auth.routes";

const app = express();
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  }),
);

const esquemaProduccion = readFileSync(
  path.join(__dirname, "graphql/schema.graphql"),
  "utf8",
);
const typeDefs =
  process.env.NODE_ENV === "test"
    ? [
        esquemaProduccion,
        readFileSync(
          path.join(__dirname, "graphql/esquema-pruebas.graphql"),
          "utf8",
        ),
      ]
    : esquemaProduccion;

const servidorGraphql = new ApolloServer({
  typeDefs,
  resolvers,
  csrfPrevention: true,
  allowBatchedHttpRequests: false,
  formatError: (error) => {
    if (error.extensions?.code === "INTERNAL_SERVER_ERROR") {
      return {
        message: "Error interno del servidor.",
        locations: error.locations,
        path: error.path,
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      };
    }
    return error;
  },
});
let inicioGraphql: Promise<void> | null = null;

export async function iniciarGraphql(): Promise<void> {
  inicioGraphql ??= servidorGraphql.start();
  await inicioGraphql;
}

/**
 * FALLA — Ajustes de configuración (OWASP A05:2021)
 *
 * Faltan:
 *  - helmet (cabeceras de seguridad: CSP, X-Content-Type-Options, HSTS...)
 *  - rate limiting global
 *  - política de CORS restringida al propio origen
 *  - helmet CSP además sirve como capa extra frente al XSS
 */
app.use("/graphql", express.json({ limit: "100kb" }));
app.use(
  "/graphql",
  express.urlencoded({ extended: true, limit: "100kb" }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  if (
    req.method !== "GET" ||
    !["/", "/index.html", "/admin.html"].includes(req.path)
  ) {
    return next();
  }

  const sesion = obtenerSesion(req);
  const cookies = leerCookies(req);
  const token =
    sesion?.csrfToken || cookies.csrf || crypto.randomBytes(32).toString("hex");

  res.cookie("csrf", token, {
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  next();
});

// Archivos subidos por el panel de administración.
app.use("/uploads", express.static(config.uploadsDir));

// Sitio web estático
app.use(express.static(path.join(__dirname, "public")));

// --- API --------------------------------------------------------------------
app.get("/api/salud", (req, res) => {
  res.json({
    ok: true,
    servicio: "cafeteria-origen",
    hora: new Date().toISOString(),
  });
});

app.post(
  "/graphql",
  limitarIntentosLogin,
  limitarOperacionGraphql,
  protegerMutacionesGraphql,
  (req, res, next) => {
    void iniciarGraphql()
      .then(() =>
        expressMiddleware(servidorGraphql, {
          context: async ({ req: solicitud, res: respuesta }) =>
            crearContexto(solicitud, respuesta),
        })(req, res, next),
      )
      .catch(next);
  },
);
app.all("/graphql", (_req, res) => {
  res.sendStatus(405);
});

app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.path === "/auth/login") return next();

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return res.status(403).json({ error: "Origen no permitido." });
      }
    } catch {
      return res.status(403).json({ error: "Origen inválido." });
    }
  }

  const sesion = obtenerSesion(req);
  const cookies = leerCookies(req);
  const esperado = sesion?.csrfToken || cookies.csrf;
  const recibido =
    (req.headers["x-csrf-token"] as string | undefined) ||
    req.body?._csrf ||
    (req.query?._csrf as string | undefined);

  if (!esperado || !recibido || recibido !== esperado) {
    return res
      .status(403)
      .json({ error: "Token anti-CSRF inválido o ausente." });
  }

  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/productos", productosRoutes);
app.use("/api/pedidos", pedidosRoutes);
app.use("/api/reportes", reportesRoutes);
app.use("/api/comentarios", comentariosRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/_diagnostico", debugRoutes);

app.use("/api", rutaNoEncontrada);

app.use(manejadorErrores);

export default app;
