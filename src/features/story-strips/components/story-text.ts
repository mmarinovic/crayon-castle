import type { Text } from "../../../i18n/text.ts"
import { Game } from "../story-strips-message.ts"
import type { Round, StoryStripsModel } from "../story-strips-message.ts"

export const captionOf = (text: Text, storyId: string, index: number): string => {
  const stories: Readonly<Record<string, Readonly<Record<string, string>>>> = text.strings.games[Game].stories
  return stories[storyId]?.[`p${index + 1}`] ?? ""
}

export const storyName = (text: Text, storyId: string): string => {
  const stories: Readonly<Record<string, Readonly<Record<string, string>>>> = text.strings.games[Game].stories
  return stories[storyId]?.name ?? storyId
}

export const tellCaption = (text: Text, model: StoryStripsModel, round: Round): string => {
  const strings = text.strings.games[Game]
  if (model.tellSelf) {
    return strings.tellYourself
  }
  return model.tell === round.blank && round.missing === "next"
    ? strings.yourEnding
    : captionOf(text, model.storyId, model.tell)
}
