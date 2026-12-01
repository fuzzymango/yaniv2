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
