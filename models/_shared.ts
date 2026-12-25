import { models, model, type InferSchemaType, type Model, type Schema } from "mongoose";

/** Re-use a compiled model across Next.js dev hot reloads, keeping the schema's inferred type. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function defineModel<S extends Schema<any>>(name: string, schema: S): Model<InferSchemaType<S>> {
  return (models[name] as Model<InferSchemaType<S>>) ?? model(name, schema);
}

export const HEX = /^#[0-9A-Fa-f]{6}$/;
export const LAGOS_DATE = /^\d{4}-\d{2}-\d{2}$/;
