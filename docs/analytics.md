# Deployment analytics

## GitHub configuration

In the repository, open **Settings > Secrets and variables > Actions > Variables**.
Add a repository variable named `VITE_GA_MEASUREMENT_ID` containing your public
GA4 web-stream Measurement ID, for example `G-XXXXXXXXXX`. Do not enter a script,
an API secret, or a private credential.

The existing `PAGES_DEPLOY_ENABLED=true` requirement still applies. Only publishing
pushes to the default branch pass the ID into the production build. Pull requests,
other branches, ordinary local builds, and development do not load Analytics.
The ID is public in the generated JavaScript in `dist/`; it is not a runtime server
setting. Push an approved change or re-run an eligible workflow after changing it.
There is no separate switch for the public pages. If the ID is already configured,
the first production deployment of this change extends tracking to those pages.

An absent, blank, or malformed ID disables loading. To disable an existing deployed
integration, remove the repository variable and rebuild/redeploy. Removing the
variable alone does not modify the live site.

## Google configuration

Before deploying with the variable set, open the GA4 property's **Admin > Data
streams**, select the web stream, and turn **Enhanced measurement** off. Do not
attach extra tags or enable user-provided data collection for this app. These
property-side settings cannot be enforced by the application. Verify that
immediate loading without an opt-in prompt is appropriate before deploying.

The Builder and the home, templates, help, terms, and contact pages in English,
French, and Arabic load the same Google tag immediately without an opt-in prompt.
The three Privacy pages, the 404 page, and preview assets do not load Analytics.
The app queues a single page-view configuration per page load, disables Google
Signals and advertising personalization, and supplies a fixed title and the
current origin/path without query strings, fragments, or referrer information.
It supplies no CV contents, user IDs, or custom events for previews or exports.
GA4 still collects its built-in session and
engagement data and receives request metadata; this is not anonymous or zero-data
collection. No application code can guarantee that a third-party script never
inspects the page. This implementation assumes a trusted GA property configuration.

On December 31, 2026, the owner confirmed extending immediate loading to these
public pages using the existing stream. The localized technical Privacy notices
at `/privacy/`, `/fr/privacy/`, and `/ar/privacy/` describe the scope and are
linked from public pages, the Builder, and its CV storage dialog. Builder links
flush pending edits and block leaving on save failure. The Privacy pages contain
no client scripts or storage access.

The disclosure explains immediate analytics loading without opt-in, possible
cookies and technical/session collection, sanitized application configuration,
and the limits of third-party isolation. It does not invent operator identity,
contact information, hosting-log practices, or provider retention periods. The
owner must supply those details and verify the live Google property and hosting
behavior before treating the page as a complete privacy notice. No legal
compliance claim is made.

Google's collection documentation is at
<https://support.google.com/analytics/answer/11593727> and
<https://support.google.com/analytics/answer/6004245>.

## Validation

Unit tests cover disabled loading, invalid IDs, single initialization, and sanitized
configuration. Browser tests stub the exact configured Google script with an empty
response and block other external HTTPS requests, so tests do not contact Google.
They cover the Builder and all public routes, including that opening template
previews does not queue another page view. They validate configuration, not
Google's actual collection or dashboard ingestion. CI tests and uploads the same
production build.

For a local enabled-build check, run the build and browser tests with the same
`PAGES_PUBLISH=true`, `VITE_GA_MEASUREMENT_ID=G-TEST123`, and `VITE_BASE_PATH` values.
Do not open that build outside the stubbed tests unless you intend to load Google.
