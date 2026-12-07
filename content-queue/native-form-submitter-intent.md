---
title: "Route form submissions by their activated button"
description: "Preserve Save and Preview as distinct browser form intents and verify that both native and scripted submission paths select the correct action."
date: 2026-12-02
category: "Web Development"
tags: ["html","forms","full-stack"]
slug: native-form-submitter-intent
attribution: ai-generated
featured: false
---

An editor has two buttons for the same draft. Save persists the draft, while Preview renders a temporary representation. A JavaScript enhancement calls the save endpoint whenever the form fires a submit event. Clicking Preview now writes to storage, even though the same form worked before JavaScript was added. The server needs to receive the action the browser actually selected.

## Give each button a form value

A named submit button contributes its value when it is the submitter. Place the default action first when that matches the intended implicit submission behavior. A form with a default button can activate that button when the browser supports implicit submission from a text field. Choose the default carefully when one action makes a durable change.

```html
<form method="post" action="/drafts/42">
  <label>Title <input name="title" required></label>
  <button name="intent" value="preview">Preview</button>
  <button name="intent" value="save">Save draft</button>
</form>
```

## Preserve the choice in the enhancement

In an enhanced submit handler, read the event's submitter and pass it to the two-argument FormData constructor. A FormData instance constructed from the form alone omits the submit button. For an app-controlled keyboard shortcut, call the form's requestSubmit method with the intended button. That path includes form validation and the submit event. Calling the form's submit method directly bypasses both.

The server should parse the intent as an explicit allowlist of actions. An absent or unrecognized intent can produce a validation response, with the draft text retained so the editor can recover. Apply the same permission checks to native and enhanced requests.

## Exercise both paths in a browser

Test each button with JavaScript enabled and disabled. Inspect the request body and verify that Preview leaves the stored draft untouched. Then repeat with an empty required field and press Enter from the title. The trade-off for sharing one endpoint is that dispatch and response handling live together. Separate routes may be easier to maintain once Preview and Save need different authorization or response lifecycles.

## References

- [WHATWG HTML, form submission and submitter behavior](https://raw.githubusercontent.com/whatwg/html/main/source)
- [WHATWG XMLHttpRequest, FormData constructor and submitter](https://raw.githubusercontent.com/whatwg/xhr/main/xhr.bs)
