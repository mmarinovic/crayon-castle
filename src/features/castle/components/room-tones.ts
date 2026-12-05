import type { RoomId } from "../../../domain/castle.ts"

export interface RoomTone {
  readonly card: string
  readonly badge: string
}

export const RoomTones: Record<RoomId, RoomTone> = {
  color: { card: "bg-cream", badge: "bg-pink text-white" },
  paint: { card: "bg-blush", badge: "bg-red text-white" },
  draw: { card: "bg-snow", badge: "bg-sky text-white" },
  make: { card: "bg-butter", badge: "bg-sun text-ink" },
  learn: { card: "bg-baby", badge: "bg-leaf text-ink" },
  think: { card: "bg-lilac", badge: "bg-grape text-white" },
  play: { card: "bg-meadow", badge: "bg-mint text-ink" },
  mine: { card: "bg-card", badge: "bg-grape text-white" }
}

export const roomBadge = "grid place-items-center flex-none border-3 border-ink rounded-2xl"
