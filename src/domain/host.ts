import { Query } from "@effect/ui"
import { Schema } from "effect"

export const InstallState = Schema.Literals(["available", "installed", "unavailable"])
export type InstallState = typeof InstallState.Type

export const InstallOutcome = Schema.Literals(["installed", "cancelled", "unavailable", "failed"])
export type InstallOutcome = typeof InstallOutcome.Type

export const SaveFailureReason = Schema.Literals(["declined", "busy", "unavailable"])
export type SaveFailureReason = typeof SaveFailureReason.Type

export const InstallTag = Query.Tag("install")

export const HostFeatures = Schema.Struct({
  canSave: Schema.Boolean,
  canPrint: Schema.Boolean
})
export type HostFeatures = typeof HostFeatures.Type
