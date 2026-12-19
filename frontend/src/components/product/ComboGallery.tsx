"use client";

import Image from "next/image";
import type { Product } from "@/types";
import type { ComboOption } from "@/lib/combos";
import { useComboSelection } from "@/components/product/ComboSelection";
import { getCategoryImage } from "@/lib/placeholder";
import { cn } from "@/lib/utils";

const photoOf = (o: ComboOption) => o.imageUrl ?? getCategoryImage(o.categorySlug);

/**
 * A set's photos: the last scent picked, large, over one tile per piece. The
 * set's own photo shows until something is picked.
 */
export function ComboGallery({ product }: { product: Product }) {
  const combo = useComboSelection();
  if (!combo) return null;

  const { pieces, picks, shown, show } = combo;
  const pick = shown === null ? null : picks[shown];
  const alt =
    pick && shown !== null
      ? `${pick.scent} ${pieces[shown].name}, ${pieces[shown].size}`
      : product.name;

  return (
    <div>
      <div className="bg-secondary relative aspect-square w-full overflow-hidden rounded-2xl">
        <Image
          src={pick ? photoOf(pick) : (product.imageUrl ?? getCategoryImage(product.categorySlug))}
          alt={alt}
          fill
          priority
          sizes="(min-width: 768px) 46vw, 100vw"
          className="object-cover"
        />
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-3">
        {pieces.map((piece, i) => {
          const picked = picks[i];
          return (
            <li key={piece.name} className="min-w-0">
              {picked ? (
                <button
                  type="button"
                  aria-label={`View ${picked.scent} ${piece.name}`}
                  aria-pressed={shown === i}
                  onClick={() => show(i)}
                  className={cn(
                    "relative block aspect-square w-full overflow-hidden rounded-lg",
                    shown === i && "ring-brand ring-2 ring-offset-2",
                  )}
                >
                  <Image
                    src={photoOf(picked)}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 15vw, 30vw"
                    className="object-cover"
                  />
                </button>
              ) : (
                <div className="border-border text-muted-foreground flex aspect-square items-center justify-center rounded-lg border border-dashed p-2 text-center text-xs">
                  Not chosen yet
                </div>
              )}
              <p className="mt-2 truncate text-sm font-semibold">{picked?.scent ?? piece.name}</p>
              <p className="text-muted-foreground truncate text-xs">
                {picked ? piece.name : piece.size}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
