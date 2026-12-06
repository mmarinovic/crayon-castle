<p align="center">
  <img src="assets/logo.svg" width="120" alt="Crayon Castle logo: three crayons standing as castle towers">
</p>

<h1 align="center">Crayon Castle</h1>

<p align="center">A free castle of coloring, painting and drawing games for kids. No ads, no accounts, nothing sent anywhere.</p>

<p align="center"><a href="https://crayoncastle.app">crayoncastle.app</a></p>

## Who it's for

Children from about 3 to 10. Little ones tap an area to fill it with color, and older kids get detailed scenes, finger painting and stickers. The packs are picture tiles, so a child who can't read yet can still find their way around.

## What's inside

The castle has more than 60 games in eight rooms. Games show what to do with pictures and can read their instructions out loud, so children who can't read yet can still play.

| Room     | Games                                                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Color    | Coloring pages, Color by number, Mystery picture, Color sort, Real colors, Rainbow maker, Butterfly wings, Listen and color                                                              |
| Paint    | Magic brushes, Garden brush, Spin art, Water marbling, Music painting, Stained glass, Beat painter, Freeze paint, Bubble prints, Splatter painting, Stamp prints, Watercolor             |
| Color    | Coloring pages, Color by number, Mystery picture, Color sort, Real colors, Rainbow maker, Butterfly wings, Listen and color, Mandala, Day and night, Copy the colors, Sunset sky         |
| Paint    | Magic brushes, Garden brush, Spin art, Water marbling, Music painting, Stained glass, Beat painter, Freeze paint                                                                         |
| Draw     | Mirror drawing, Kaleidoscope, Dot to dot, Trace letters, Scratch art, Line pictures, Copy cat, Squiggle together, Maze, Finish the picture, Square by square, Draw it!                   |
| Make     | Make your own, Sticker maker, Coloring book maker, Cards and masks, Fold and snip, Cake bakery, Robot workshop, Snowman stack                                                            |
| Learn    | Mixing lab, Color wheel, Light and dark, Warm and cool, Color hunt, Color steps, Paint drops, Story strips, Shadow puppets, Color words, Letter painting, Opposites                      |
| Draw     | Mirror drawing, Kaleidoscope, Dot to dot, Trace letters, Scratch art, Line pictures, Copy cat, Squiggle together                                                                         |
| Make     | Make your own, Sticker maker, Coloring book maker, Cards and masks, Fold and snip, Cake bakery, Robot workshop, Snowman stack, Kite maker, Pizza maker, Puppet maker, Flowerbed          |
| Learn    | Mixing lab, Color wheel, Light and dark, Warm and cool, Color hunt, Color steps, Paint drops, Story strips, Shadow puppets                                                               |
| Think    | Switch track, Paint scale, Sunbeam, Loom weaver, Lanterns, Paint factory, Neighbor quilt, Ink press, Painted towers, Sneaky shades, Color market, Mood stage, Shape mosaic, Treasure map |
| Play     | Rainbow road, Jigsaw, Memory, Spot the difference, Bead patterns, Echo bells, Fish pond, Odd one out, Color bingo, Paint pipes, Bubble pop, Hide and seek                                |
| My stuff | Your gallery and your own coloring pages                                                                                                                                                 |

Each game adjusts to the child: the age chip sets where it starts, and levels go up or down with how it's going.

Everything is saved on the device. It works offline and can be installed like an app.

## Contributing

### Add pictures

The most helpful thing you can add is a picture, or a whole pack of them.

- A picture is one SVG file in `pictures/<pack>/`.
- A pack is a folder of pictures with a `pack.yml`.
- [`pictures/README.md`](pictures/README.md) explains the format and the drawing rules.

Pictures must be kid-friendly and original: no characters, logos or brands from films, TV or games.

### Add a language

The app speaks English and Croatian. A new language is one file:

- Copy `locales/en.yml` to `locales/<code>.yml`, such as `de.yml`, and translate the values.
- Picture and pack names are translated in the pictures themselves, with a block named after your language code.
- Anything you haven't translated yet shows in English, so you can start small.
- [`locales/README.md`](locales/README.md) has the details.

### Add a game

A game is a folder in `src/features/<game>/` with its page, messages and components, plus an entry in `src/catalog/castle.ts`. Anything two games share goes in `src/components/game-kit/`, and the game's rules go in `src/engine/` with tests. [`AGENTS.md`](AGENTS.md) has the rules.

### Other ways to help

Can't draw it yourself? Open an issue and describe the picture you'd like.

To change code, read [`AGENTS.md`](AGENTS.md): it describes how the code is organized and the rules for it, for people and AI assistants alike.

## Running it locally

```bash
bun install
bun run dev
```

Before you open a pull request, run `bun run check`.

Be kind. This is a project for children and the people who love them.

## License

[MIT](LICENSE)
