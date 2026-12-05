export const KidShapeIds = ["circle", "square", "triangle", "star", "heart", "diamond"] as const
export type KidShape = (typeof KidShapeIds)[number]
