# zadrian.ch

Adrian Brunner's CV as a timeline you scroll through. A skater follows a river of ice while school runs beside it as a path of books and work runs on railway tracks. Tracks that ran in parallel are visible side by side. In May 2020 the ice ends and work becomes the main track.

## Change the content

All text on the site comes from two Markdown files, plus a folder of logos. There is no second copy in the code.

| File | Holds |
| --- | --- |
| [`content/cv.md`](content/cv.md) | Name, intro, and every hockey, school and work entry |
| [`content/logos`](content/logos) | Logos named in `cv.md` |
| [`content/site.md`](content/site.md) | Buttons, labels and other small texts |

An entry in `cv.md` looks like this:

```markdown
### IT Project Manager

- Organisation: Puzzle ITC
- Dates: 2020-05 to 2023-03
- Main track: yes
- Sign: PUZZLE ITC
- Logo: puzzle
- Colour: #1e5a96
- Scenery: containers

One or two sentences about the role.
```

- **Dates** places the entry on the timeline. Both months count. Use `today` for a current role.
- **Shown as** (optional) replaces the date text a visitor reads, for example `2019 to 2023` when the months are not worth showing.
- **Main track** marks what the timeline follows at that date. Exactly one entry is the main track at any time.
- **Sign** is the short name written into the scene.
- **Logo** shows a file from [`content/logos`](content/logos) in place of the sign. Write the file name without its ending.
- **Colour** (school and work) paints the train, the containers and the sign.
- **Milestone** marks something you reached, as `2023-07, What was reached`. It needs a **Trophy**: `flags`, `diplomas` or `cap`.
- **Stop** (hockey only) marks a loan within a club's years, as `2019-11, SIGN, What happened`.
- **Stats** (hockey only) holds regular season games, goals and assists. Points and the career totals are added up from it.
- **Colours** (hockey only) are the two jersey colours.
- **Scenery** (school and work) is `none`, `school`, `campus`, `workshop`, `factory`, `containers`, `team` or `towers`.
- **Lane** (work only) is `2` for a job that ran beside another one.
- **To confirm** marks a fact that still needs a check. Visitors see a "to confirm" tag until you delete the line.

The build stops and names the line if something in the Markdown is wrong.

## Run it

```sh
npm install
npm run dev     # local site, reloads when you save the Markdown
npm test        # checks the content
npm run build   # writes the site to dist/
```

## Publish

`.github/workflows/site.yml` tests and builds every pull request, and publishes `main` to GitHub Pages. Before the first publish, set **Settings > Pages > Source** to **GitHub Actions**.
