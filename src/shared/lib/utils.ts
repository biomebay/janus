import { Atom } from "@reatom/core";
import { useAtom } from "@reatom/npm-solid-js";
import { Accessor } from "solid-js";

export const useAtomAccessor = <T,>($value: Atom<T>): Accessor<T> => useAtom($value)[0]
