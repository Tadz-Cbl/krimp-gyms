# Add or correct a gym

You need a GitHub account, and nothing to install. If you prefer to fill in a form, [open an issue](../../issues/new/choose) and we will change the file for you.

## In your browser

**1.** Open the file of the country in [`gyms/`](gyms) (`de.csv` for Germany) and click the pencil. The first time, GitHub asks you to click **Fork this repository**: it makes your own copy to write in.

**2.** Add a line anywhere, or correct one. The order does not matter.

```csv
x-example-gym-gent,Example Gym,Gent,,51.03169,3.75769,https://example.com
```

In this order, separated by commas:

- **id**: for a new gym, `x-` then its name and its town, in small letters without accents, with hyphens. **Never change the id of a gym that is already there**: climbers are attached to it.
- **name**: as the gym writes it. With a comma in it, put it between quotes: `"Bloc, the gym"`.
- **town**
- **region**: in France the number of the department (`31`, `2A`). Elsewhere leave it empty: two commas in a row.
- **latitude, longitude**: on [openstreetmap.org](https://www.openstreetmap.org), zoom in as much as you can with the gym in the middle. The address of the page ends with the two numbers: `#map=19/51.03169/3.75769`.
- **website**: starts with `https://`. Leave it empty if there is none.

**3.** Click **Commit changes**, then **Propose changes** and **Create pull request**. Say how you know: you climb there, or the page of the gym that says it.

A check reads your change. For your first one, it waits until we start it. If something is wrong, it says which line and what to write instead: open **Files changed** to see it.

**A gym that closed for good:** delete its line, with a link that says so. Five gyms at most in one pull request.

**A gym that moved or changed its name:** correct its line and keep its id. If it moved more than 1 km, the check refuses it on purpose: say so in the pull request, with a link, and we accept it by hand.

## Where to start

[The open tasks](https://github.com/athaus45/krimp-gyms/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) list gyms to look at, country by country. Or begin with:

- **Your own gym**, and the others in your town.
- **A gym without a website** in the file of your country: find its page, or tell us it does not exist.
- **A gym whose website is gone**: it often means a gym that closed or changed its name.
- **A country you know well**: read its file, and remove what is not a gym open to visitors.

## Rules

- **Only what you know yourself or what the gym says**, on its door or its website.
- **Never copy from Google Maps, from another app or from another directory.** Their data is not free, even when you can see it.
- **Only what is in the columns.** No phone number, no mail address, no name of a person.
- **Indoor gyms open to visitors.** A gym for members only, a school wall, a crag or an adventure park does not go here.
- By proposing a change, you accept that it is published under the [Open Database License](gyms/LICENSE.md).

Your correction also helps everyone on [OpenStreetMap](https://www.openstreetmap.org): if you have an account there, make it there too.

## With a copy on your computer

With [Node.js](https://nodejs.org) 22 or later, nothing to install:

```bash
npm run check   # what the pull request will check, compared with the list online
npm run fix     # puts the lines in order
npm test
```

### Find the websites that are gone

```bash
node scripts/websites.mjs be
```

### Look for gyms that OpenStreetMap has and we do not

```bash
node scripts/osm-download.mjs be
node scripts/osm-select.mjs be
```

It only adds lines, never touches those already there, and never brings back a gym that someone removed (`scripts/refused.txt` keeps those refused before the first version). Read what it adds before you propose it. `private/osm/be.out.txt` says what it left out, and why. To add one of those anyway, give its id:

```bash
node scripts/osm-select.mjs be on123456
```

### Add a country

Add its line to `src/countries.js`, then run the two commands above with its code.

## AI help

Welcome, as long as you say so in the pull request and checked every gym yourself. A gym that nobody has checked is worse than a missing gym.
