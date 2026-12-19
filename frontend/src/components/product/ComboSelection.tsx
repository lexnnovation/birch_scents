"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { ComboOption, ComboPiece } from "@/lib/combos";

interface ComboSelection {
  pieces: ComboPiece[];
  /** The scent picked for each piece, null until picked. */
  picks: (ComboOption | null)[];
  /** The piece whose photo is shown large; null shows the set's own photo. */
  shown: number | null;
  choose: (index: number, variantId: string) => void;
  show: (index: number) => void;
}

const ComboSelectionContext = createContext<ComboSelection | null>(null);

/** The scents picked for a set, or null on an ordinary product's page. */
export const useComboSelection = () => useContext(ComboSelectionContext);

/** Shares the picked scents between a set's photos and its buy panel. */
export function ComboSelectionProvider({
  pieces,
  children,
}: {
  pieces: ComboPiece[] | null;
  children: React.ReactNode;
}) {
  const [picks, setPicks] = useState<(ComboOption | null)[]>(() => pieces?.map(() => null) ?? []);
  const [shown, setShown] = useState<number | null>(null);

  const value = useMemo(
    () =>
      pieces && {
        pieces,
        picks,
        shown,
        choose: (index: number, variantId: string) => {
          const option = pieces[index].options.find((o) => o.variantId === variantId) ?? null;
          setPicks((current) => current.map((pick, i) => (i === index ? option : pick)));
          setShown(index);
        },
        show: setShown,
      },
    [pieces, picks, shown],
  );

  return <ComboSelectionContext value={value}>{children}</ComboSelectionContext>;
}
