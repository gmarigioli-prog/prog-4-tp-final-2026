import type { GraphQLResolveInfo } from 'graphql';
import type { Producto as ProductoModel, Pedido as PedidoModel, PedidoConItems as PedidoConItemsModel, PedidoItem as PedidoItemModel, Comentario as ComentarioModel, UsuarioSesion as UsuarioSesionModel } from '../tipos';
import type { Contexto } from './contexto';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: number; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type FiltroProductos = {
  texto?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<Scalars['String']['input']>;
  variedad?: InputMaybe<Scalars['String']['input']>;
};

export type ItemPedidoInput = {
  cantidad?: InputMaybe<Scalars['Int']['input']>;
  productoId?: InputMaybe<Scalars['ID']['input']>;
};

export type Mutation = {
  __typename?: 'Mutation';
  cambiarEstadoPedido: Pedido;
  crearPedido: PedidoConItems;
  crearResena: Resena;
  login: Usuario;
  logout: Scalars['String']['output'];
  resetear: Scalars['Boolean']['output'];
  sembrar: Scalars['Boolean']['output'];
};


export type MutationCambiarEstadoPedidoArgs = {
  estado: Scalars['String']['input'];
  id: Scalars['ID']['input'];
};


export type MutationCrearPedidoArgs = {
  cliente: InputMaybe<Scalars['String']['input']>;
  items: InputMaybe<Array<ItemPedidoInput>>;
  mesa: InputMaybe<Scalars['String']['input']>;
};


export type MutationCrearResenaArgs = {
  autor: InputMaybe<Scalars['String']['input']>;
  calificacion: InputMaybe<Scalars['Int']['input']>;
  texto: InputMaybe<Scalars['String']['input']>;
};


export type MutationLoginArgs = {
  password: InputMaybe<Scalars['String']['input']>;
  username: InputMaybe<Scalars['String']['input']>;
};

export type Pedido = {
  __typename?: 'Pedido';
  cliente: Maybe<Scalars['String']['output']>;
  creadoEn: Scalars['String']['output'];
  estado: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  items: Array<PedidoItem>;
  mesa: Maybe<Scalars['String']['output']>;
  total: Scalars['Float']['output'];
};

export type PedidoConItems = {
  __typename?: 'PedidoConItems';
  cliente: Maybe<Scalars['String']['output']>;
  creadoEn: Scalars['String']['output'];
  estado: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  items: Array<PedidoItem>;
  mesa: Maybe<Scalars['String']['output']>;
  total: Scalars['Float']['output'];
};

export type PedidoItem = {
  __typename?: 'PedidoItem';
  cantidad: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  precioUnitario: Scalars['Float']['output'];
  producto: Producto;
  subtotal: Scalars['Float']['output'];
};

export type PedidoSeguimiento = {
  __typename?: 'PedidoSeguimiento';
  creadoEn: Scalars['String']['output'];
  estado: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  items: Array<PedidoItem>;
  total: Scalars['Float']['output'];
};

export type Producto = {
  __typename?: 'Producto';
  activo: Scalars['Boolean']['output'];
  descripcion: Scalars['String']['output'];
  gramos: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  precio: Scalars['Float']['output'];
  precioBase: Scalars['Float']['output'];
  precioPorGramo: Scalars['Float']['output'];
  tamano: Maybe<Scalars['String']['output']>;
  tipo: Scalars['String']['output'];
  variedad: Maybe<Scalars['String']['output']>;
};

export type Query = {
  __typename?: 'Query';
  pedido: Maybe<PedidoSeguimiento>;
  pedidos: Array<Pedido>;
  producto: Maybe<Producto>;
  productos: Array<Producto>;
  resenas: Array<Resena>;
  variedades: Array<Scalars['String']['output']>;
  yo: Usuario;
};


export type QueryPedidoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryPedidosArgs = {
  estado: InputMaybe<Scalars['String']['input']>;
  limite: InputMaybe<Scalars['Int']['input']>;
  mesa: InputMaybe<Scalars['String']['input']>;
};


export type QueryProductoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryProductosArgs = {
  filtro: InputMaybe<FiltroProductos>;
  limite: InputMaybe<Scalars['Int']['input']>;
};


export type QueryResenasArgs = {
  limite: InputMaybe<Scalars['Int']['input']>;
};

export type Resena = {
  __typename?: 'Resena';
  autor: Maybe<Scalars['String']['output']>;
  calificacion: Maybe<Scalars['Int']['output']>;
  creadoEn: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  texto: Maybe<Scalars['String']['output']>;
};

export type Usuario = {
  __typename?: 'Usuario';
  id: Scalars['ID']['output'];
  nombre: Maybe<Scalars['String']['output']>;
  rol: Scalars['String']['output'];
  username: Scalars['String']['output'];
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<unknown, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, unknown, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: unknown[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  FiltroProductos: FiltroProductos;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPedidoInput: ItemPedidoInput;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  Pedido: ResolverTypeWrapper<PedidoModel>;
  PedidoConItems: ResolverTypeWrapper<PedidoConItemsModel>;
  PedidoItem: ResolverTypeWrapper<PedidoItemModel>;
  PedidoSeguimiento: ResolverTypeWrapper<PedidoConItemsModel>;
  Producto: ResolverTypeWrapper<ProductoModel>;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  Resena: ResolverTypeWrapper<ComentarioModel>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  Usuario: ResolverTypeWrapper<UsuarioSesionModel>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  Boolean: Scalars['Boolean']['output'];
  FiltroProductos: FiltroProductos;
  Float: Scalars['Float']['output'];
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  ItemPedidoInput: ItemPedidoInput;
  Mutation: Record<PropertyKey, never>;
  Pedido: PedidoModel;
  PedidoConItems: PedidoConItemsModel;
  PedidoItem: PedidoItemModel;
  PedidoSeguimiento: PedidoConItemsModel;
  Producto: ProductoModel;
  Query: Record<PropertyKey, never>;
  Resena: ComentarioModel;
  String: Scalars['String']['output'];
  Usuario: UsuarioSesionModel;
};

export type MutationResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  cambiarEstadoPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCambiarEstadoPedidoArgs, 'estado' | 'id'>>;
  crearPedido?: Resolver<ResolversTypes['PedidoConItems'], ParentType, ContextType, Partial<MutationCrearPedidoArgs>>;
  crearResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, Partial<MutationCrearResenaArgs>>;
  login?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, Partial<MutationLoginArgs>>;
  logout?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  resetear?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  sembrar?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type PedidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Pedido'] = ResolversParentTypes['Pedido']> = {
  cliente?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['PedidoItem']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
};

export type PedidoConItemsResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['PedidoConItems'] = ResolversParentTypes['PedidoConItems']> = {
  cliente?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['PedidoItem']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
};

export type PedidoItemResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['PedidoItem'] = ResolversParentTypes['PedidoItem']> = {
  cantidad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  precioUnitario?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  producto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType>;
  subtotal?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
};

export type PedidoSeguimientoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['PedidoSeguimiento'] = ResolversParentTypes['PedidoSeguimiento']> = {
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['PedidoItem']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
};

export type ProductoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Producto'] = ResolversParentTypes['Producto']> = {
  activo?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  gramos?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precio?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  precioBase?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  precioPorGramo?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  tamano?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type QueryResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  pedido?: Resolver<Maybe<ResolversTypes['PedidoSeguimiento']>, ParentType, ContextType, RequireFields<QueryPedidoArgs, 'id'>>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<QueryPedidosArgs>>;
  producto?: Resolver<Maybe<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductoArgs, 'id'>>;
  productos?: Resolver<Array<ResolversTypes['Producto']>, ParentType, ContextType, Partial<QueryProductosArgs>>;
  resenas?: Resolver<Array<ResolversTypes['Resena']>, ParentType, ContextType, Partial<QueryResenasArgs>>;
  variedades?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  yo?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType>;
};

export type ResenaResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Resena'] = ResolversParentTypes['Resena']> = {
  autor?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calificacion?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  texto?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type UsuarioResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Usuario'] = ResolversParentTypes['Usuario']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  rol?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  username?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type Resolvers<ContextType = Contexto> = {
  Mutation?: MutationResolvers<ContextType>;
  Pedido?: PedidoResolvers<ContextType>;
  PedidoConItems?: PedidoConItemsResolvers<ContextType>;
  PedidoItem?: PedidoItemResolvers<ContextType>;
  PedidoSeguimiento?: PedidoSeguimientoResolvers<ContextType>;
  Producto?: ProductoResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  Resena?: ResenaResolvers<ContextType>;
  Usuario?: UsuarioResolvers<ContextType>;
};

