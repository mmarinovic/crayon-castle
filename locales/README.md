# Languages

Every language is one file here, named with its language code: `en.yml`, `hr.yml`, `de.yml`, `pt-BR.yml`. English is the reference: it lists every text the app shows.

## Add a language

1. Copy `en.yml` to `<code>.yml` and set `name:` to the language's own name, such as `Deutsch`.
2. Translate the values, never the keys. Keep every `{placeholder}` exactly as it is, such as `{count}` or `{name}`.
3. Texts with a number list plural forms. Use the forms your language needs: English has `one` and `other`, Croatian has `one`, `few` and `other`. `other` is always required. The [Unicode plural rules](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html) list the forms for each language.
4. Run `bun run dev` and pick your language with the globe button in the top bar.

You don't have to translate everything at once. Anything missing shows in English, and `bun run pictures` lists what's missing.

## Translate pictures and packs

Picture and pack names live with the pictures. Add a block with your language code to a picture's `<metadata>`:

```yaml
level: simple
tags: [cat, kitten]
hr:
  name: Mačka
  tags: [mačka, mače]
```

A block can have `name`, `tags` and `finish`. A pack's `pack.yml` takes the same kind of block with `name`, `description` and `words`. Translated tags and words are what children type into search, so use the words people would really search for.

## Checks

`bun run pictures` checks every language file against `en.yml`. It fails on a key that isn't in `en.yml`, a changed `{placeholder}`, or a block for a language that has no file here, and it warns about missing texts. The same check runs on every pull request.
