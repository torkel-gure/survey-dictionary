# PAD: The Protectionist Attitudes Database

The website of PAD (this repository: survey-dictionary), with two parts: the survey questions and the harmonized variables.

A searchable dictionary of every variable in the survey-country-year overview files
(`../Existing survey data/Overview files/*.RData`). Colleagues can:

1. search all question labels and variable names by keyword, optionally filtered to one or
   more survey programmes (the checklist under "Filter: survey programmes", applied with
   "Apply filter"),
2. open a question to see **where it was asked**: a country × year coverage grid plus a table of every dataset,
3. click datasets or grid cells to compare **answer distributions** side by side,
4. browse by programme (**Survey programmes** tab): one card per programme, and a programme page
   with its datasets by country × year and the same search / question / distribution tools,
   limited to that programme,
5. export (**Export** tab): collect questions with the bookmark marker on each result, choose per
   question the programmes, coverage table, distributions (by clicking country-year cells) and a
   comment, edit the title, subtitle and methodology text, and **Compile information to Word**
   (.docx, A4, Times New Roman 12 pt, 1.5 spacing). **Save overview source** downloads the
   selection and settings as JSON, which can be loaded again in the Export tab.

Counts: "datasets" are distinct overview files: survey-country-year, or survey-country-wave
where a programme fielded several waves in one year (BESP, VOTER, USCES modules, JGSS 2017-18).
Each dataset shows its source data file and the survey's documentation link (codebooks and
questionnaires). The survey data files themselves are not distributed. One dataset can contain
several variables with the same label, so the dataset table has one row per variable.

### Overview source files (export)

`format: "survey-dictionary-overview-source"`, `version: 1`. Questions are identified by their
normalised label (`key`, stable across data rebuilds) plus the question id of the build they were
saved with (`id`, `dataBuilt`); distributions by overview file name and variable name. Loading
checks the structure, matches questions by id (same build) or key (other builds), and reports
questions or distributions that no longer exist.

6. follow the coding (**Harmonized variables** tab). What is selected leads the view: all questions, one construct or one
   question. A world map (Robinson projection) shows country by country where it exists; a click opens a world region, and
   there a country and its subnational regions, with respondents or simple averages on the map (averages on one color scale
   from 0 to 100 percent, the same everywhere). A country page leads with its
   timelines on one axis from 1980 to 2025: every observation, and the harmonized timelines through them. Click a region to see
   what its respondents answered, wave by wave, and the source data behind it, then a source to see how its region codes were coded.
   Below the map, "Change and regional differences" shows the national share in every wave (joined only within one question),
   each region against it, and how much regions differ once sampling error is taken out (`site/harmonized_measures.js`; the
   numbers come from `R/measures.R` in the harmonization project, in `data/harmonized/measures/`). For the two
   globalization questions the reader can add linked values to the first chart: estimates from another question, for waves
   that did not ask this one (`linked` in the country's file, from `R/linked.R` there). They are off at first, enter no
   other number, and are a file of their own in the export (`linked_values.csv`). Codes that could not be coded stay off the
   map and are listed with their label. The **Timelines** tab lists every timeline, with downloads; two buttons reset the
   country and the questions to all. The data
   (`site/data/harmonized/`) come from the survey harmonization project and are uploaded by `deploy_data.ps1` when present.

How to cite: every page shows a citation of **PAD: The Protectionist Attitudes Database** (Torkel Gure; the name in title
case in every style, and no access date, which is the citing researcher's to add) at the bottom right, for the part in view: Survey questions (dated by `meta.json.gz`'s build) or Harmonized variables (dated by
`harmonized/version.json.gz`, which `install_site_data()` writes). One function in `site/cite.js` makes it in APA,
Chicago, Harvard and BibTeX, for the box and for the `citation.txt` in every harmonized ZIP (the Timelines list too); the Word export and the
saved overview source carry it inside the file.

Data quality: the README of every harmonized download (the export ZIPs and the Timelines list) opens with a note that
some coding errors may remain and that researchers are responsible for checking that the data they use are coded
correctly (`HX_QUALITY_NOTE` in `site/harmonized_export.js`; Torkel, 2026-12-04).

It is a static website: plain HTML/JS with pre-built, gzipped JSON data. There is no server
process, so it opens quickly and costs almost nothing to host. Search runs in the browser
over ~75k questions, and a question's details (every place it was asked plus all its
distributions) are fetched only when someone opens it.

## Layout

```
build_data.R      R script: reads all overview .RData files -> site/data/
site/
  index.html, app.js, style.css   the app
  export.js                       Export tab: selection, Word document (docx library, loaded on demand), save/load
  cite.js                         the citation box and citation.txt (APA, Chicago, Harvard, BibTeX)
  data/meta.json.gz               programmes, countries, datasets (wave, source file, survey url),
                                  survey files from the mapping files that were not included
  data/index.json.gz              one row per distinct question (for search)
  data/keys.json.gz               normalised label per question (for saved export files)
  data/q/<n>.json.gz              question shards: occurrences + distributions
```

## Rebuilding the data

Run whenever overview files have been added or changed (about 20 minutes for ~5,000 files).
It also reads `../Existing survey data/Drive mapping files/*_variables.xlsx` to list survey files
that produced no overview, with a reason (year range over two years without a year variable,
unreadable file, or not processed).

```
Rscript build_data.R
```

Test on a random subset first by setting `SD_SAMPLE=200`.

How questions are grouped: labels are lower-cased, and leading question codes
(`Q8T.`, `1.`, `QA11B`, `96PO:`) and punctuation are removed. Identical results form one
question. The label variants inside a group are listed on the question page. Variables
without a label are grouped by programme + variable name.

How distributions are stored:
- Variables with ≤ 25 value rows keep every row, including answer options nobody chose.
- Up to 60 non-empty values are listed in full.
- Beyond that, unlabelled numeric values (ages, IDs, weights, incomes) become a 20-bin
  histogram, and labelled codes (e.g. "Don't know") are still listed.
- Non-numeric, high-cardinality variables keep their 30 most common values.

## Running locally

```
python -m http.server 8765 --directory site
```

Then open http://localhost:8765. Opening `index.html` directly from disk will not work,
because browsers block `fetch` from `file://`.

## Hosting

- **App code:** this GitHub repository. GitHub Pages serves `site/` via the workflow in
  `.github/workflows/pages.yml` on every push to `main`.
- **Data:** the public GCS bucket `gs://survey-data-509608/data/` (project `survey-data-509608`,
  region `us-central1`). `site/config.js` points the published site there; on localhost it
  reads `site/data/` instead. The bucket allows cross-origin reads (CORS) from any site.

After a rebuild, upload the data (needs the Google Cloud CLI, logged in):

```
powershell -ExecutionPolicy Bypass -File deploy_data.ps1
```

The data files are gzipped and the app decompresses them itself, so no special object
metadata is needed. `meta.json.gz` is served with `no-cache`, and its build stamp versions
every other data file, so a new upload is visible immediately.

### Versions: a dated copy of every pushed build

After each upload, `deploy_data.ps1` and `deploy_harmonized_changed.ps1` run `archive_version.ps1`, which keeps a copy
of the build in the bucket under `data/versions/<part>/<version>/` (Torkel, 2026-11-30). The part is `dictionary`
(Survey questions) or `harmonized` (Harmonized variables); the version is the part's build stamp, written
`YYYY-MM-DD_HHMM` (from `meta.json.gz` and `harmonized/version.json.gz`), the same build date the citation names. The
copy is made inside the bucket, only when the bucket serves exactly the local build, and is checked file by file (MD5).
Each version gets a row in `versions.csv` and the tag `pad-<part>-<version>`: here on the site commit that was live
(pushed to GitHub), and for the harmonized part also in the harmonization project, on the commit that holds the
build's export. To go back to a version, check out its tag and copy its folder back over the live one, e.g.
`gcloud storage cp -r "gs://survey-data-509608/data/versions/harmonized/<version>/*" gs://survey-data-509608/data/harmonized/`.
The archive is as public as the live data, respondent rows included.

Links are shareable: the URL keeps the view, search text, programme filter, sort order and
open question (e.g. `#s=trust&p=ESS,WVS&q=123`, `#v=programmes`, `#v=prog&pg=ESS&s=trust`). Question ids change when the data is rebuilt.
