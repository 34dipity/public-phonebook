---
date: 2026-12-25
---

# Parse directory pages and storage listings as inert documents

## Status

Proposed.

## Context

[The dependency audit](https://github.com/34dipity/public-phonebook/issues/457) requires a version of `domutils` that the current Cheerio selector engine can't use.
Directory collection reads public HTML and relies on relational selectors.
Storage retention needs an accurate object list from an XML response.

## Decision

Use [jsdom](https://github.com/jsdom/jsdom#readme) with its default script and network restrictions in the Node.js tools.
Use HTML parsing for directory pages and XML parsing for storage responses.
Read fields from the direct children of the expected listing root.
Reject malformed or ambiguous listings before using the results.

## Alternatives

Overriding the transitive dependency breaks the current selector engine.
Two specialized parsers would reduce the cost of reading XML but add another tree model and a separate dependency chain.

## Consequences

The tools load a larger parser.
Keep parsing out of the web client and Worker runtime.

## Confirmation

Exercise the directory selectors, headings, table spans, and link labels.
Verify paginated listings and reject incomplete or duplicate fields.
Require the audit and browser tests to pass.
Reconsider the parser if representative collection runs exceed their memory budget.
