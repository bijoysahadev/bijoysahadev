# Holo Card README — setup (free, ~5 min)

1. Go to https://github.com/new and create a PUBLIC repo named exactly: bijoysahadev
   (same as your username = it shows on your profile page).
2. Upload everything in this folder: README.md, generate.js, assets/, .github/
   (.github is a hidden folder — make sure it uploads. Easiest: use git or GitHub Desktop.)
3. Repo Settings -> Actions -> General -> Workflow permissions
   -> "Read and write permissions" -> Save.
4. Actions tab -> "Update Holo Card" -> Run workflow.
   It pulls your real stats, photo, languages, streaks and heatmap, and refreshes every day.

Edit text: change CONFIG at the top of generate.js (bio, featured repos, number of cards).
Custom photo: add avatar.jpg to the repo; otherwise your GitHub profile picture is used.

If the heatmap/streak looks empty or low: the default token only sees public activity.
For private contributions too, create a classic Personal Access Token (scope: read:user),
add it in Settings -> Secrets and variables -> Actions as GH_PAT, then re-run the workflow.
