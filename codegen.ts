import type { CodegenConfig } from "@graphql-codegen/cli";

const plugins = ["typescript", "typescript-resolvers"];
const configuracion = {
  plugins,
  config: {
    contextType: "./contexto#Contexto",
    enumsAsTypes: true,
    useTypeImports: true,
    scalars: {
      ID: {
        input: "string",
        output: "number",
      },
    },
    mappers: {
      Producto: "../tipos#Producto",
      Pedido: "../tipos#Pedido",
      PedidoConItems: "../tipos#PedidoConItems",
      PedidoSeguimiento: "../tipos#PedidoConItems",
      PedidoItem: "../tipos#PedidoItem",
      Resena: "../tipos#Comentario",
      Usuario: "../tipos#UsuarioSesion",
    },
    mapperTypeSuffix: "Model",
    avoidOptionals: {
      field: true,
      object: true,
    },
  },
};

const config: CodegenConfig = {
  overwrite: true,
  generates: {
    "src/graphql/tipos-generados.ts": {
      schema: "src/graphql/schema.graphql",
      ...configuracion,
    },
    "src/graphql/tipos-pruebas-generados.ts": {
      schema: [
        "src/graphql/schema.graphql",
        "src/graphql/esquema-pruebas.graphql",
      ],
      ...configuracion,
    },
  },
};

export default config;
