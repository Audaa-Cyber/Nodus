import React from "react";

// Run hook effects deterministically without a browser or a second React renderer.
export function createHookHarness() {
  const slots = [];
  let cursor = 0, dirty = false, component, props, result;
  let pending = [];
  const changed = (before, after) => !before || !after || before.length !== after.length || before.some((v, i) => !Object.is(v, after[i]));
  const memo = (factory, deps) => {
    const index = cursor++;
    if (!slots[index] || changed(slots[index].deps, deps)) slots[index] = { deps, value: factory() };
    return slots[index].value;
  };
  const hooks = { ...React,
    useState(initial) {
      const index = cursor++;
      slots[index] ??= { value: typeof initial === "function" ? initial() : initial };
      return [slots[index].value, update => {
        const value = typeof update === "function" ? update(slots[index].value) : update;
        if (!Object.is(value, slots[index].value)) { slots[index].value = value; dirty = true; }
      }];
    },
    useRef(initial) { const index = cursor++; slots[index] ??= { current: initial }; return slots[index]; },
    useMemo: memo,
    useCallback: (fn, deps) => memo(() => fn, deps),
    useEffect(effect, deps) {
      const index = cursor++;
      if (!slots[index] || changed(slots[index].deps, deps)) {
        const previous = slots[index];
        slots[index] = { deps, cleanup: previous?.cleanup };
        pending.push(() => { slots[index].cleanup?.(); slots[index].cleanup = effect(); });
      }
    },
  };
  hooks.useLayoutEffect = hooks.useEffect;
  return { hooks,
    render(fn = component, values = props) { component = fn; props = values; cursor = 0; dirty = false; result = component(props); return result; },
    async flush() {
      for (let i = 0; i < 12; i++) {
        const effects = pending; pending = []; effects.forEach(run => run());
        await new Promise(resolve => setImmediate(resolve));
        if (dirty) this.render();
        else if (!pending.length) return result;
      }
      throw new Error("Hook effects did not settle");
    },
    dispose() { for (const slot of slots) slot?.cleanup?.(); },
    get result() { return result; },
  };
}
