import type { Model, Operation } from "./index.js";

export abstract class XVModel {
  static fields: Model["fields"];
}
const metadata = new WeakMap<
  typeof XVModel,
  { name: string; access?: Operation[]; extension: boolean }
>();
export function model(options: { name: string; access: Operation[] }) {
  return (target: typeof XVModel) => {
    metadata.set(target, { ...options, extension: false });
  };
}
export function extend(name: string) {
  return (target: typeof XVModel) => {
    metadata.set(target, { name, extension: true });
  };
}
export function describe(target: typeof XVModel, extension: boolean): Model {
  const value = metadata.get(target);
  if (!value || value.extension !== extension)
    throw Error("Missing or invalid decorator: " + target.name);
  return {
    name: value.name,
    fields: target.fields,
    access: value.access ?? [],
  };
}
