<p align="center">
  <img src="assets/logo.svg" width="120" alt="Crayon Castle logo: three crayons standing as castle towers">
</p>

<h1 align="center">Crayon Castle</h1>

<p align="center">A free coloring game for kids. No ads, no accounts, nothing sent anywhere.</p>

<p align="center"><a href="https://crayoncastle.app">crayoncastle.app</a></p>

## Who it's for

Children from about 3 to 10. Little ones tap an area to fill it with color, and older kids get detailed scenes, finger painting and stickers. The packs are picture tiles, so a child who can't read yet can still find their way around.

Everything is saved on the device. It works offline and can be installed like an app.

It speaks English and Croatian, and it's built so any family can add their own language.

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
