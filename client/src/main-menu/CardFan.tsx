/**
 * Three low cards fanned above the menu's title (#292): a picture of the game, not a part of it.
 *
 * Drawn with the table's own `PlayingCard`, so the menu's cards are exactly the cards a
 * player is about to be dealt. The tilts are fixed in the stylesheet (`.menu__fan`), the
 * middle card upright and the outer two leaning out. Hidden from assistive technology and
 * never tappable: it says nothing the title doesn't.
 *
 * The cards keep their `data-card-id`. The flight layer that looks cards up by it runs only
 * at the table, which is never drawn with the menu.
 */

import type { Card } from "@yaniv/shared";
import { PlayingCard } from "../shared/PlayingCard.tsx";

const FAN: readonly Card[] = [
  { id: "spades-A", suit: "spades", rank: "A", value: 1 },
  { id: "hearts-2", suit: "hearts", rank: "2", value: 2 },
  { id: "clubs-3", suit: "clubs", rank: "3", value: 3 },
];

export function CardFan() {
  return (
    <div className="menu__fan" aria-hidden="true">
      {FAN.map((card) => (
        <PlayingCard key={card.id} card={card} />
      ))}
    </div>
  );
}
