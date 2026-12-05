export const CopyColorNames = ["red", "blue", "yellow", "green", "purple"] as const
type CopyColorName = (typeof CopyColorNames)[number]

const CopyColors: Readonly<Record<CopyColorName, string>> = {
  red: "#E53935",
  blue: "#1E88E5",
  yellow: "#FDD835",
  green: "#43A047",
  purple: "#8E24AA"
}

export const copyColor = (index: number): string => CopyColors[CopyColorNames[index] ?? "red"]
