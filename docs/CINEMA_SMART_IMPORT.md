# Cinema Smart Link Import

Phase 2.6 extends the existing Cinema Club catalogue. Open **Add a title**, paste a YouTube link and choose **Fetch details**. Review a single result in the normal title editor. For multiple links, edit the preview rows, select the ones to keep, and save the selection together. Manual entry remains available. Supported links include watch, youtu.be, Shorts, live and embed URLs with a valid video ID. Tracking parameters and timestamps are removed from the saved reference. An existing reference is recognized even when its title was previously catalogued under a different media type. Duplicate links are flagged. The batch checks for duplicates again inside its write transaction and never overwrites a catalogue record.

## Metadata and network behavior

The importer requests title, channel and thumbnail from YouTube's listed oEmbed provider. It ignores provider HTML. The only automatic requests are triggered by **Fetch details**. They send canonical video URLs, omit credentials and referrers, and cap parallel imports at three. The batch accepts up to 20 links. Thumbnail fetches are limited to matching paths on YouTube's image host. Valid thumbnails pass through the existing photo processor and save as local JPEG data. Missing metadata leaves the link available for manual completion, and unavailable thumbnails fall back to the regular poster placeholder or a manual poster upload. Browsing a saved title makes no YouTube requests.

An isolated Chromium browser at the actual GitHub Pages origin, `https://amankumarsingh23.github.io`, read HTTP 200 oEmbed responses and HTTP 200 thumbnail bytes for `8ETRd0mgWAI` and `dQw4w9WgXcQ`. These are observed results for two public videos. Availability depends on the video, network and provider. Runtime and release date stay blank on import. They are available for manual entry because oEmbed does not supply reliable values for them. [YouTube's oEmbed registration](https://oembed.org/providers/youtube) and [YouTube Data API video metadata](https://developers.google.com/youtube/data/reference/rest/v3/videos).

## Watching and learning

YouTube titles use the existing local watchlist, priority, rating, review and screening records. Categories include Educational, Podcast, Interview, Tutorial, Documentary and Entertainment. The catalogue and watchlist can filter by these categories. A manually entered resume position creates a timestamped outbound URL. When duration is known, the title shows the recorded position as a portion of that duration. Viewing sessions preserve their separately logged minutes and outcomes. Video playback requires connectivity. Atlas does not read YouTube watch history or automatically update progress.

Takeaways are private catalogue text. The title can link to existing Skill Universe concepts and expeditions by their canonical IDs. Deleting a linked record makes it unavailable without affecting the title, and attaching a reference creates no learning session or mastery event.

## Publication and storage

The Cinema Gazette distinguishes films, series, YouTube and other media. YouTube counts come from screenings inside the issue's range. Watchlist additions and a saved resume position do not count as screenings. Editors can select video highlights, and can separately include private takeaway excerpts in a private issue. Earlier published snapshots keep their original data.

The change adds optional fields and a catalogue enum value, with no IndexedDB version change or new stores. Database names remain the same. ZIP v10 carries the new catalogue properties and thumbnail data through existing export and restore. The importer still reads earlier supported backups. For recovery from a ZIP containing YouTube titles, use this checkpoint or a later compatible build. Earlier builds do not recognize the added media type. Production remains on Release 3 pending the combined Release 4 promotion.
