"use client";

import { useId } from "react";
import Image from "next/image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ComboPiece } from "@/lib/combos";
import { getCategoryImage } from "@/lib/placeholder";

/** One scent menu for each piece of a set, e.g. the three in the Birch Trio. */
export function ComboPicker({
  pieces,
  chosen,
  onChoose,
  showMissing,
}: {
  pieces: ComboPiece[];
  /** The chosen variant id for each piece, "" until picked. */
  chosen: string[];
  onChoose: (index: number, variantId: string) => void;
  /** Mark the pieces still to pick, after a try at adding to the cart. */
  showMissing: boolean;
}) {
  const id = useId();

  return (
    <div className="mt-6 space-y-4">
      <p className="font-heading text-lg font-bold">Choose your scents</p>
      {pieces.map((piece, index) => {
        const missing = showMissing && !chosen[index];
        return (
          <div key={piece.name}>
            <p id={`${id}-${index}`} className="mb-1.5 text-sm font-semibold">
              {piece.name} <span className="text-muted-foreground font-normal">· {piece.size}</span>
            </p>
            <Select value={chosen[index]} onValueChange={(value) => onChoose(index, value)}>
              <SelectTrigger
                aria-labelledby={`${id}-${index}`}
                aria-invalid={missing}
                aria-describedby={missing ? `${id}-${index}-error` : undefined}
                className="bg-card w-full rounded-xl px-3 text-base data-[size=default]:h-14"
              >
                <SelectValue placeholder={`Choose from ${piece.options.length} scents`} />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-80">
                {piece.options.map((option) => (
                  <SelectItem key={option.variantId} value={option.variantId} className="text-base">
                    <span className="flex items-center gap-3">
                      <Image
                        src={option.imageUrl ?? getCategoryImage(option.categorySlug)}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 rounded-lg object-cover"
                      />
                      {option.scent}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {missing && (
              <p id={`${id}-${index}-error`} className="text-destructive mt-1.5 text-sm">
                Please choose a scent
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
