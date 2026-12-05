import type { Html } from "@effect/ui/html"
import type { Preferences } from "../../domain/preferences.ts"
import type { Text } from "../../i18n/text.ts"
import type { IconName } from "../icon.ts"
import { RailButton } from "./rail-layout.ts"
import { SquareButton } from "./play-controls.ts"

export interface SoundChange {
  readonly sound: boolean
}

export interface PreferencesRequest {
  readonly preferences: Preferences
}

export interface SoundToggleOptions<M> {
  readonly sound: boolean
  readonly text: Text
  readonly toggled: (change: SoundChange) => M
}

export const soundLook = (sound: boolean, text: Text): { readonly icon: IconName; readonly label: string } =>
  sound ? { icon: "soundOn", label: text.strings.ui.soundOn } : { icon: "soundOff", label: text.strings.ui.soundOff }

export const SoundRailButton = <M>(h: Html.H<M>, options: SoundToggleOptions<M>) =>
  RailButton(h, {
    ...soundLook(options.sound, options.text),
    message: options.toggled({ sound: !options.sound }),
    pressed: options.sound
  })

export const SoundSquareButton = <M>(h: Html.H<M>, options: SoundToggleOptions<M>) => {
  const look = soundLook(options.sound, options.text)
  return SquareButton(h, look.icon, look.label, options.toggled({ sound: !options.sound }))
}

export const requestSound =
  <PageEvent>(requested: (request: PreferencesRequest) => PageEvent) =>
  <PageStep>(
    $: { readonly props: PreferencesRequest; readonly emit: (event: PageEvent) => PageStep },
    { sound }: SoundChange
  ): PageStep =>
    $.emit(requested({ preferences: { ...$.props.preferences, sound } }))
