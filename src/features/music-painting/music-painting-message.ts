import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { SongIds } from "../../constants/music-painting-songs.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { InstrumentIds, Tempos } from "../../engine/music-painting.ts"

export const Instrument = Schema.Literals(InstrumentIds)
const Tempo = Schema.Literals(Tempos)
export const Song = Schema.Literals(SongIds)

export const MusicPaintingMessage = UiSchema.TaggedEnum({
  PickedInstrument: { instrument: Instrument },
  PickedTempo: { tempo: Tempo },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  ClickedPlay: {},
  ClickedTurnSoundOn: {},
  ChangedPad: { marks: Schema.Number, song: Schema.NullOr(Schema.String) },
  ClickedSongs: {},
  RequestedCloseSongs: {},
  PickedSong: { song: Song },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishMusicPainting: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishMusicPainting: {},
  ClickedSavePainting: {},
  SucceededSaveMusicPainting: {},
  FailedSaveMusicPainting: { reason: SaveFailureReason },
  ClickedPrintPainting: {},
  ClickedPaintAgain: {},
  ClickedKeepPainting: {}
})
export type MusicPaintingMessage = typeof MusicPaintingMessage.Type

export const MusicPaintingModel = Schema.Struct({
  instrument: Instrument,
  tempo: Tempo,
  playing: Schema.Boolean,
  played: Schema.Boolean,
  marks: Schema.Number,
  song: Schema.NullOr(Song),
  songsOpen: Schema.Boolean,
  startOverOpen: Schema.Boolean,
  finishedOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String),
  drawer: PadDrawer
})
export type MusicPaintingModel = typeof MusicPaintingModel.Type
