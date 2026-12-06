import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import Home from "../app/page";

test("introduces Xfluence Finder and its three-step workflow", () => {
  const html = renderToStaticMarkup(<Home />);

  assert.match(html, /Xfluence Finder/);

  const describe = html.indexOf("Describe");
  const discover = html.indexOf("Discover");
  const shortlist = html.indexOf("Shortlist");

  assert.ok(describe >= 0, "renders the Describe step");
  assert.ok(discover > describe, "renders Discover after Describe");
  assert.ok(shortlist > discover, "renders Shortlist after Discover");
  assert.match(html, /campaign/i);
  assert.match(html, /ranked X creators/i);
  assert.match(html, /export/i);
});
