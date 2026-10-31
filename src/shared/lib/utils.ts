import { Atom, } from "@reatom/core";
import { useAtom } from "@reatom/npm-solid-js";
import { Accessor } from "solid-js";

// Unused after getFirst/getLast were commented out.
// type MaybeAccessor<T> = T | undefined | null | (() => T | undefined | null);
//
// function access<T>(v: MaybeAccessor<T[]>): T[] | undefined | null {
//   return typeof v === "function" ? (v as Function)() : v;
// }

// Unused: kept for later, do not import.
// export const getFirst = <T>(list: MaybeAccessor<T[]>) => {
//   return createMemo(() => {
//     const l = access(list);
//     return (Array.isArray(l) && l.length > 0) ? l[0] : undefined;
//   });
// };
//
// export const getLast = <T>(list: MaybeAccessor<T[]>) => {
//   return createMemo(() => {
//     const l = access(list);
//     return (Array.isArray(l) && l.length > 0) ? l[l.length - 1] : undefined;
//   });
// };
export const useAtomAccessor = <T,>($value: Atom<T>): Accessor<T> => useAtom($value)[0]
