# Krimp gyms

The climbing gyms of Europe, in simple files that anyone can correct. It is made for [Krimp](https://krimpclimb.com), a climbing app, which shows the French gyms today; the other countries will follow.

**Your gym is missing, has moved or has closed?** [Fix it in two minutes](CONTRIBUTING.md), without installing anything.

## What is in it

One file per country in [`gyms/`](gyms), one line per gym:

| Column | |
|---|---|
| `id` | Never changes, even when the gym changes its name |
| `name` | As the gym writes it |
| `city` | The town people would say |
| `region` | France: number of the department. Elsewhere: free, often empty |
| `lat`, `lon` | Position |
| `website` | The page of the gym, when it is known |

Listed: indoor gyms open to visitors, for bouldering or for ropes. Not listed: crags, outdoor walls, adventure parks, school walls, and sports centres where climbing is one activity among many.

**Outside France, nobody has checked these gyms one by one yet.** A program chose them from OpenStreetMap on 30 December 2026: expect gyms that are missing, closed, or not really gyms. Of 50 drawn at random, 43 were confirmed, 3 were wrong and 4 could not be confirmed. France was also corrected with the pages of the gym chains and the list of the Ministry of Sports. Your corrections are what this repository is for.

## Use it

Take the files as they are, or make a single JSON with [Node.js](https://nodejs.org) 22 or later. There is nothing to install:

```bash
npm run build
```

It writes `dist/gyms.json`. The public writes the names and the websites: escape them before you show them in a page.

## License

**Data**: © OpenStreetMap contributors, Krimp gyms contributors, under the [Open Database License](gyms/LICENSE.md). Credit it, and share your improvements. For France, also Data ES (French Ministry of Sports, Licence Ouverte, read on 24 December 2026).

**Code**: [MIT license](LICENSE).
