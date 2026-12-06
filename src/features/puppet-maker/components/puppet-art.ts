import type { Html } from "@effect/ui/html"
import { SvgParts } from "../../../components/svg-parts.ts"
import { PuppetViewBox, puppetParts } from "../../../engine/puppet-maker.ts"
import type { Puppet } from "../../../engine/puppet-maker.ts"

export interface PuppetArtOptions {
  readonly puppet: Puppet
  readonly talking: boolean
}

export const PuppetArt = <M>(h: Html.H<M>, options: PuppetArtOptions) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: PuppetViewBox, "aria-hidden": "true" })
    .children(SvgParts(h, puppetParts(options.puppet, options.talking)))
