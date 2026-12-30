// The battle behind the face that the prototype's judges use.
import type { Core } from "../prototype/table";
import type { Save, Watch } from "../prototype/world";
import { battleWith } from "./battle";
import type { HostOptions } from "./battle";
import type { KernelOf } from "./host";
import { kernelOf } from "./kernel";
import { masked } from "./mask";

type Rules = Pick<Save, "rules">;
/** With every effect of the handwritten rules hidden, or as they were written. */
export function coreWith(
  options: HostOptions = {},
  isMasked = false,
  kernel: KernelOf = kernelOf,
): Core {
  const core = battleWith(kernel, options);
  if (!isMasked) return core as unknown as Core;
  const hidden = new Map<unknown, unknown>();
  const hide = <S extends Rules>(save: S): S => ({
    ...save,
    rules: save.rules.map((rule) => {
      const key = JSON.stringify(rule);
      if (!hidden.has(key)) hidden.set(key, masked(rule));
      return hidden.get(key);
    }),
  });
  return {
    ...core,
    open: (save: Save, listener?: Watch) => core.open(hide(save), listener),
    submit: (save: Save, id: string, answer: unknown) => ({
      ...core.submit(hide(save), id, answer),
      rules: save.rules,
    }),
    look: (save: Pick<Save, "world" | "rules">, id: string) =>
      core.look(hide(save), id),
    options: (save: Pick<Save, "world" | "rules">, id: string) =>
      core.options(hide(save), id),
  } as unknown as Core;
}
